import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Guest } from "@/components/room/data";
import { wealthLevel } from "@/lib/wealth-catalog";

type SeatRow = { seat_number: number; user_id: string | null; seat_status: string; mic_enabled: boolean };
type RoomRow = { id: string; owner_id: string; name: string | null; title: string | null; description: string | null; notice: string | null; cover_url: string | null; cover: string | null; background_url: string | null; country: string | null; room_uid: number | null; room_type: "public" | "private"; status: "active" | "closed"; mode_id: string | null; seat_count: number | null; member_tag_text: string | null; member_tag_style: string | null; updated_at: string };
type ChatRow = { id: string; sender_id: string; body: string | null; created_at: string };
type GiftEventRow = { id: string; sender_id: string; receiver_id: string; catalog_id: string; gift_name: string; quantity: number; total_price: number; created_at: string; metadata: Record<string, unknown> | null };
type GiftStatRow = { id: string; receiver_id: string; total_price: number; is_refunded: boolean };
type RoomGiftStats = { total: number; byReceiver: Record<string, number> };
type RoomGiftEvent = { id: string; senderId: string; receiverId: string; catalogId: string; giftName: string; quantity: number; totalPrice: number; createdAt: string; senderName: string; receiverName: string; batchId: string; batchTotal: number };
type RoomMessage = { id: string; senderId: string; text: string; senderName: string; createdAt: string };

function roomDiagnostic(error: unknown, phase: string) {
  const value = error as { message?: string; code?: string; details?: string; hint?: string } | null;
  const rawMessage = value?.message || (error instanceof Error ? error.message : String(error ?? ""));
  // P0001 is raised for an active room ban. Do not present it as a temporary kick.
  const message = phase === "join_room" && value?.code === "P0001" && /تم طردك من هذه الغرفة/.test(rawMessage)
    ? "تم حظرك من هذه الغرفة؛ اطلب من صاحب الغرفة رفع الحظر."
    : rawMessage;
  const parts = [
    message,
    value?.code ? `الكود: ${value.code}` : "",
    value?.details ? `التفاصيل: ${value.details}` : "",
    value?.hint ? `اقتراح الخادم: ${value.hint}` : "",
  ].filter(Boolean);
  return `المرحلة: ${phase}\n${parts.join("\n") || "لم يرجع الخادم تفاصيل إضافية."}`;
}

export function useRoomSync(roomId: string, userId: string, password: string | null = null, passwordAttempt = 0) {
  const [seats, setSeats] = useState<SeatRow[]>([]);
  const [members, setMembers] = useState<Guest[]>([]);
  const [admins, setAdmins] = useState<string[]>([]);
  const [banned, setBanned] = useState<string[]>([]);
  const [bannedMembers, setBannedMembers] = useState<{ id: string; publicId?: string | number | null; name: string; img: string; owner: boolean }[]>([]);
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [ready, setReady] = useState(false);
  const [joinedAt, setJoinedAt] = useState<string | null>(null);
  const [removedFromRoom, setRemovedFromRoom] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [giftEvents, setGiftEvents] = useState<RoomGiftEvent[]>([]);
  const [giftRecipientIds, setGiftRecipientIds] = useState<string[]>([]);
  const [giftStats, setGiftStats] = useState<RoomGiftStats>({ total: 0, byReceiver: {} });
  const giftStatsReady = useRef(false);
  const processedGiftStatEvents = useRef(new Set<string>());
  const pendingGiftStatEvents = useRef(new Map<string, GiftStatRow>());
  // Prevent an older full refresh from overwriting a newer live roster fetch.
  const rosterRequestSequence = useRef(0);

  const refreshGiftStats = useCallback(async () => {
    giftStatsReady.current = false;
    const rows: GiftStatRow[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase
        .from("room_gift_events")
        .select("id,receiver_id,total_price,is_refunded")
        .eq("room_id", roomId)
        .eq("is_refunded", false)
        .order("created_at", { ascending: true })
        .range(offset, offset + 999);
      if (error) throw error;
      const page = (data ?? []) as GiftStatRow[];
      rows.push(...page);
      if (page.length < 1000) break;
    }

    const ids = new Set(rows.map((event) => event.id));
    let total = 0;
    const byReceiver: Record<string, number> = {};
    for (const event of rows) {
      const value = Math.max(0, Number(event.total_price) || 0);
      total += value;
      byReceiver[event.receiver_id] = (byReceiver[event.receiver_id] ?? 0) + value;
    }
    for (const event of pendingGiftStatEvents.current.values()) {
      if (ids.has(event.id) || event.is_refunded) continue;
      const value = Math.max(0, Number(event.total_price) || 0);
      total += value;
      byReceiver[event.receiver_id] = (byReceiver[event.receiver_id] ?? 0) + value;
      ids.add(event.id);
    }
    pendingGiftStatEvents.current.clear();
    processedGiftStatEvents.current = ids;
    setGiftStats({ total, byReceiver });
    giftStatsReady.current = true;
  }, [roomId]);

  const refresh = useCallback(async () => {
    const rosterRequest = ++rosterRequestSequence.current;
    const [seatResult, memberResult, chatResult, moderatorResult, roomResult, recipientResult] = await Promise.all([
      supabase.from("room_seats").select("seat_number,user_id,seat_status,mic_enabled").eq("room_id", roomId).order("seat_number"),
      supabase.from("room_members").select("user_id,role,last_seen_at").eq("room_id", roomId),
      supabase.from("chat_messages").select("id,sender_id,body,created_at").eq("room_id", roomId).eq("message_type", "text").is("deleted_at", null).order("created_at", { ascending: true }).limit(100),
      supabase.from("room_moderators").select("user_id").eq("room_id", roomId),
      supabase.from("rooms").select("id,owner_id,name,title,description,notice,cover_url,cover,background_url,country,room_uid,room_type,status,mode_id,seat_count,member_tag_text,member_tag_style,updated_at").eq("id", roomId).single(),
      (supabase as any).rpc("get_room_gift_recipient_ids", { p_room_id: roomId }),
    ]);
    if (seatResult.error) console.warn("Room seats unavailable; keeping the member roster independent", seatResult.error.message);
    if (memberResult.error) console.warn("Room member table is not directly readable; using the guarded recipient RPC", memberResult.error.message);
    if (chatResult.error) throw chatResult.error;
    if (moderatorResult.error) throw moderatorResult.error;
    if (roomResult.error) throw roomResult.error;
    const banResult = roomResult.data.owner_id === userId
      ? await supabase.from("room_bans").select("user_id,action_type,expires_at").eq("room_id", roomId)
      : { data: [], error: null };
    if (banResult.error) throw banResult.error;

    const seatRows = (seatResult.data ?? []) as SeatRow[];
    const chatRows = (chatResult.data ?? []) as ChatRow[];
    const memberRows = memberResult.data ?? [];
    const moderatorIds = new Set((moderatorResult.data ?? []).map((row) => row.user_id));
    setAdmins(memberRows.filter((member) => member.role === "admin" || moderatorIds.has(member.user_id)).map((member) => member.user_id));
    const activeBanRows = (banResult.data ?? []).filter((row) => !row.expires_at || new Date(row.expires_at).getTime() > Date.now());
    const bannedIds = activeBanRows.map((row) => row.user_id);
    setBanned(bannedIds);
    const permanentBanIds = activeBanRows.filter((row) => row.action_type !== "kick").map((row) => row.user_id);
    const bannedProfiles = permanentBanIds.length
      ? await supabase.from("profiles").select("id,uid,public_id,display_name,name,avatar_url,avatar").in("id", permanentBanIds)
      : { data: [], error: null };
    if (bannedProfiles.error) throw bannedProfiles.error;
    setBannedMembers((bannedProfiles.data ?? []).map((profile) => ({ id: profile.id, publicId: profile.uid ?? profile.public_id ?? null, name: profile.display_name || profile.name || "مستخدم", img: profile.avatar_url || profile.avatar || "", owner: false })));
    setRoom(roomResult.data as RoomRow);
    // Build the room roster from both authoritative live membership and occupied seats.
    // The RPC applies visibility rules; the authenticated membership query is merged
    // below so short heartbeat gaps do not make active room guests disappear.
    const liveRecipientIds = recipientResult.error ? [] : (recipientResult.data ?? []).map((row: { user_id: string }) => row.user_id).filter((id: string) => !!id);
    if (recipientResult.error) console.warn("Gift recipient RPC unavailable; merging authenticated room membership rows", recipientResult.error.message);
    const activeMemberIds = memberRows
      // room_members is the authoritative audience list. Allow a longer mobile
      // heartbeat grace period so background throttling cannot hide real guests.
      .filter((member) => !!member.last_seen_at && new Date(member.last_seen_at).getTime() > Date.now() - 45 * 1000)
      .map((member) => member.user_id);
    // The gift RPC validates that every receiver is a real room_members row.
    // Keep the picker aligned with that same authoritative, visibility-filtered RPC;
    // adding seat-only IDs creates entries that can never pass the send transaction.
    // The RPC can validly return an empty array when its visibility check has
    // no rows, even while the room_members query already contains active members.
    // Fall back on those same server-validated room_members rows only when the RPC
    // has no visible result; never use seat-only IDs because gift payment checks
    // room_members membership before charging the sender.
    const roomUserIds = [...new Set([...liveRecipientIds, ...activeMemberIds])]
      .filter((id) => !!id);
    // Only users with a fresh room heartbeat (or returned by the guarded
    // live-recipient RPC) belong in the visible roster. A stale occupied seat
    // must never make an offline user appear as present in the room.
    const rosterIds = roomUserIds;
    const profileIds = [...new Set([
      ...rosterIds,
      ...chatRows.map((message) => message.sender_id),
    ])];
    const profileRows = profileIds.length
      ? await supabase.from("profiles").select("id,display_name,name,avatar_url,avatar,vip,vip_until,gift_value,uid,public_id,special_id").in("id", profileIds)
      : { data: [], error: null };
    if (profileRows.error) console.warn("Room profile details unavailable; showing members with fallback names", profileRows.error.message);
    const profiles = new Map((profileRows.data ?? []).map((profile) => [profile.id, profile]));
    const sentGiftTotals = new Map<string, number>();
    if (profileIds.length) {
      try {
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await (supabase as any).from("room_gift_events")
            .select("sender_id,total_price")
            .in("sender_id", profileIds)
            .eq("is_refunded", false)
            .order("created_at", { ascending: true })
            .range(offset, offset + 999);
          if (error) throw error;
          for (const event of data ?? []) {
            sentGiftTotals.set(event.sender_id, (sentGiftTotals.get(event.sender_id) ?? 0) + Math.max(0, Number(event.total_price ?? 0)));
          }
          if ((data ?? []).length < 1000) break;
        }
      } catch (error) {
        console.warn("Room gift totals unavailable; recipient roster remains usable", error);
      }
    }

    if (rosterRequest !== rosterRequestSequence.current) return;
    setGiftRecipientIds(roomUserIds);
    const rows = rosterIds.map((memberId) => {
      const p = profiles.get(memberId);
      const occupiedSeat = seatRows.find((seat) => seat.user_id === memberId);
      return {
        seat: occupiedSeat ? occupiedSeat.seat_number + 1 : 0,
        uid: memberId,
        publicId: String(p?.uid ?? p?.public_id ?? ""),
        specialId: String(p?.special_id ?? ""),
        name: p?.display_name || p?.name || "مستخدم",
        img: p?.avatar_url || p?.avatar || "",
        vip: p?.vip_until && new Date(p.vip_until).getTime() > Date.now() ? Number(p.vip || 0) : 0,
        wealth: wealthLevel(Number(p?.gift_value ?? 0)),
        city: "",
        gifts: sentGiftTotals.get(memberId) ?? 0,
        fans: 0,
      };
    });
    setSeats(seatRows);
    setMembers(rows);
    setMessages(chatRows.map((row) => {
      const profile = profiles.get(row.sender_id);
      return { id: row.id, senderId: row.sender_id, text: row.body ?? "", senderName: profile?.display_name || profile?.name || "مستخدم", createdAt: row.created_at };
    }));
    // Gift visuals are populated only by live INSERT events below; historical rows never replay.
  }, [roomId, userId]);

  // Refresh the lightweight room roster periodically so missed Realtime events
  // cannot leave the gift recipient picker empty or stale.
  const refreshRoster = useCallback(async () => {
    const rosterRequest = ++rosterRequestSequence.current;
    const [seatResult, memberResult, recipientResult] = await Promise.all([
      supabase.from("room_seats").select("seat_number,user_id,seat_status,mic_enabled").eq("room_id", roomId).order("seat_number"),
      supabase.from("room_members").select("user_id,role,last_seen_at").eq("room_id", roomId),
      (supabase as any).rpc("get_room_gift_recipient_ids", { p_room_id: roomId }),
    ]);
    if (seatResult.error) console.warn("Room seats unavailable during recipient refresh", seatResult.error.message);
    if (memberResult.error) console.warn("Room member table is not directly readable; using the guarded recipient RPC", memberResult.error.message);
    const seatRows = (seatResult.data ?? []) as SeatRow[];
    const memberRows = memberResult.data ?? [];
    const liveRecipientIds = recipientResult.error ? [] : (recipientResult.data ?? []).map((row: { user_id: string }) => row.user_id).filter((id: string) => !!id);
    const activeMemberIds = memberRows
      // room_members is the authoritative audience list. Allow a longer mobile
      // heartbeat grace period so background throttling cannot hide real guests.
      .filter((member) => !!member.last_seen_at && new Date(member.last_seen_at).getTime() > Date.now() - 45 * 1000)
      .map((member) => member.user_id);
    // The RPC applies stealth and recent-heartbeat rules. Merge it with the
    // authenticated room_members view: the gift transaction validates membership,
    // and mobile browsers can pause timers long enough to miss the short RPC window.
    const giftIds = [...new Set([...liveRecipientIds, ...activeMemberIds])]
      .filter((id) => !!id);
    // Do not resurrect offline users from stale seat rows or room ownership.
    // The current user is retained only while their room_members heartbeat is fresh.
    const rosterIds = giftIds;
    const profileResult = rosterIds.length
      ? await supabase.from("profiles").select("id,display_name,name,avatar_url,avatar,vip,vip_until,uid,public_id,special_id,gift_value").in("id", rosterIds)
      : { data: [], error: null };
    if (profileResult.error) console.warn("Gift recipient profile details unavailable; retaining recipient identities", profileResult.error.message);
    if (rosterRequest !== rosterRequestSequence.current) return;
    const profiles = new Map((profileResult.data ?? []).map((profile) => [profile.id, profile]));
    setGiftRecipientIds(giftIds);
    setSeats(seatRows);
    setMembers((current) => {
      const previous = new Map(current.map((member) => [member.uid, member]));
      return rosterIds.map((id) => {
        const profile = profiles.get(id);
        const old = previous.get(id);
        const seat = seatRows.find((row) => row.user_id === id);
        return {
          seat: seat ? seat.seat_number + 1 : 0,
          uid: id,
          publicId: String(profile?.uid ?? profile?.public_id ?? old?.publicId ?? ""),
          specialId: String(profile?.special_id ?? old?.specialId ?? ""),
          name: profile?.display_name || profile?.name || old?.name || "مستخدم",
          img: profile?.avatar_url || profile?.avatar || old?.img || "",
          vip: profile?.vip_until && new Date(profile.vip_until).getTime() > Date.now() ? Number(profile.vip || 0) : old?.vip || 0,
          wealth: profile ? wealthLevel(Number(profile.gift_value ?? 0)) : old?.wealth ?? wealthLevel(0),
          city: old?.city ?? "",
          gifts: old?.gifts ?? 0,
          fans: old?.fans ?? 0,
        };
      });
    });
  }, [roomId, userId, room?.owner_id]);

  useEffect(() => {
    if (!roomId || !userId) return;
    setGiftEvents([]);
    pendingGiftStatEvents.current.clear();
    processedGiftStatEvents.current.clear();
    let active = true;
    let joinedRoom = false;
    let heartbeat: number | undefined;
    let rosterRefreshTimer: number | undefined;
    let rosterDebounceTimer: number | undefined;
    const scheduleRosterRefresh = () => {
      if (!active) return;
      if (rosterDebounceTimer !== undefined) window.clearTimeout(rosterDebounceTimer);
      rosterDebounceTimer = window.setTimeout(() => {
        rosterDebounceTimer = undefined;
        if (active) void refreshRoster().catch((error) => console.warn("Live room roster refresh failed", error));
      }, 30);
    };
    // Refresh this user's room presence immediately after joining and whenever
    // the app returns to the foreground. Waiting for the first 25s interval
    // left a newly joined member with an old heartbeat during gift selection.
    const pulseRoom = async () => {
      if (!active || !joinedRoom) return;
      const beat = await supabase.rpc("heartbeat_room", { p_room_id: roomId });
      if (beat.error) {
        if (active) setSyncError(roomDiagnostic(beat.error, "heartbeat_room"));
        return;
      }
      // A false heartbeat means this client no longer has a room_members row.
      // Rejoin through the normal guarded RPC (which still enforces bans/passwords)
      // instead of silently remaining in a room UI with no gift-eligible identity.
      if (beat.data === false) {
        // The heartbeat row can expire while the app is backgrounded. Snapshot
        // the current mic seat before the guarded rejoin, because join_room may
        // clear a stale seat while recreating room membership.
        const { data: previousSeat } = await supabase.from("room_seats")
          .select("seat_number,seat_status,mic_enabled")
          .eq("room_id", roomId).eq("user_id", userId).maybeSingle();
        const joined = await supabase.rpc("join_room", { p_room_id: roomId, p_password: password });
        const joinPayload = joined.data as { ok?: boolean; error?: string } | null;
        const joinFailure = joined.error?.message ?? String(joinPayload?.error ?? "");
        if (joined.error || joinFailure || joinPayload?.ok === false) {
          if (active && (joinFailure.includes("ROOM_PASSWORD_REQUIRED") || joinFailure.includes("ROOM_PASSWORD_INVALID") || joinFailure.includes("ROOM_PASSWORD_RATE_LIMIT"))) {
            setPasswordRequired(true);
            setPasswordError(joinFailure.includes("ROOM_PASSWORD_INVALID") ? "كلمة المرور غير صحيحة" : joinFailure.includes("ROOM_PASSWORD_RATE_LIMIT") ? "تم إيقاف المحاولات 5 دقائق بعد 5 كلمات مرور خاطئة." : null);
          } else if (active) setSyncError(roomDiagnostic(joined.error ?? new Error(joinFailure || "تعذر إعادة دخول الغرفة."), "join_room"));
          return;
        }
        if (active && previousSeat?.seat_status === "occupied") {
          const restored = await supabase.rpc("set_room_seat", {
            p_room_id: roomId, p_seat_number: previousSeat.seat_number,
            p_user_id: userId, p_seat_status: "occupied",
          });
          if (restored.error) {
            console.warn("Could not restore the previous room mic seat after heartbeat recovery", restored.error.message);
          } else if (previousSeat.mic_enabled) {
            const micRestored = await supabase.rpc("set_room_seat_mic", { p_room_id: roomId, p_enabled: true });
            if (micRestored.error) console.warn("Could not restore microphone state after heartbeat recovery", micRestored.error.message);
          }
        }
      }
      if (active) void refreshRoster().catch((error) => console.warn("Live gift recipient refresh failed", error));
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void pulseRoom();
    };
    // Best-effort immediate leave when the WebView/app is closed. If the OS
    // kills the process without dispatching pagehide, the short heartbeat
    // expiry still removes the user from the live roster.
    const onPageHide = () => {
      if (joinedRoom) void supabase.rpc("leave_room", { p_room_id: roomId });
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    const channel = supabase.channel(`room-state:${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "room_seats", filter: `room_id=eq.${roomId}` }, () => scheduleRosterRefresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "room_members", filter: `room_id=eq.${roomId}` }, (payload) => { if (payload.eventType === "DELETE" && (payload.old as { user_id?: string })?.user_id === userId) { if (active) setRemovedFromRoom(true); return; } scheduleRosterRefresh(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` }, async (payload) => {
        if (!active) return;
        if (payload.eventType === "DELETE") {
          const removedId = String((payload.old as { id?: string })?.id ?? "");
          if (removedId) setMessages((current) => current.filter((message) => message.id !== removedId));
          return;
        }
        const row = payload.new as ChatRow;
        if (!row?.id || !row.sender_id) return;
        const { data: profile } = await supabase.from("profiles").select("display_name,name").eq("id", row.sender_id).maybeSingle();
        if (!active) return;
        const message = { id: row.id, senderId: row.sender_id, text: row.body ?? "", senderName: profile?.display_name || profile?.name || "مستخدم", createdAt: row.created_at };
        setMessages((current) => [...current.filter((item) => item.id !== message.id), message].slice(-100));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "room_gift_events", filter: `room_id=eq.${roomId}` }, (payload) => {
        const event = payload.new as GiftStatRow;
        if (event?.id) {
          if (!giftStatsReady.current) {
            pendingGiftStatEvents.current.set(event.id, event);
          } else if (!processedGiftStatEvents.current.has(event.id)) {
            processedGiftStatEvents.current.add(event.id);
            if (!event.is_refunded) {
              const value = Math.max(0, Number(event.total_price) || 0);
              setGiftStats((current) => ({
                total: current.total + value,
                byReceiver: { ...current.byReceiver, [event.receiver_id]: (current.byReceiver[event.receiver_id] ?? 0) + value },
              }));
            }
          }
        }
        const row = payload.new as GiftEventRow;
        if (active && row?.id && row.sender_id && row.receiver_id) {
          // Sender and receiver profiles are already in the live room roster.
          // Avoid two extra profile reads for every recipient in a batch gift.
          const event: RoomGiftEvent = {
            id: row.id,
            senderId: row.sender_id,
            receiverId: row.receiver_id,
            catalogId: row.catalog_id,
            giftName: row.gift_name,
            quantity: Number(row.quantity ?? 1),
            totalPrice: Number(row.total_price ?? 0),
            createdAt: row.created_at,
            senderName: "مستخدم",
            receiverName: "مستخدم",
            batchId: String(row.metadata?.batch_id ?? ""),
            batchTotal: Math.max(1, Number(row.metadata?.batch_total ?? 1) || 1),
          };
          setGiftEvents((current) => current.some((item) => item.id === event.id)
            ? current
            : [...current, event].slice(-100));
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "room_gift_events", filter: `room_id=eq.${roomId}` }, () => {
        if (!active) return;
        void refreshGiftStats().catch((e) => console.warn("Room gift totals refresh failed", e));
        void refresh().catch((e) => setSyncError(roomDiagnostic(e, "room_realtime_refresh")));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "room_gift_events", filter: `room_id=eq.${roomId}` }, () => {
        if (!active) return;
        void refreshGiftStats().catch((e) => console.warn("Room gift totals refresh failed", e));
        void refresh().catch((e) => setSyncError(e.message));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "room_moderators", filter: `room_id=eq.${roomId}` }, () => { if (active) void refresh().catch((e) => setSyncError(e.message)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "room_bans", filter: `room_id=eq.${roomId}` }, () => { if (active) void refresh().catch((e) => setSyncError(e.message)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` }, () => { if (active) void refresh().catch((e) => setSyncError(e.message)); });

    const waitForSubscription = () => new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error("انتهت مهلة الاتصال المباشر بالغرفة. تحقق من اتصال الإنترنت ثم أعد المحاولة.")), 15000);
      channel.subscribe((status, error) => {
        if (status === "SUBSCRIBED") {
          window.clearTimeout(timeout);
          resolve();
          // Reconcile seats and room members immediately after every realtime
          // reconnect so a missed event cannot leave stale occupancy on screen.
          if (active && joinedRoom) void refreshRoster().catch((refreshError) => console.warn("Room roster reconnect sync failed", refreshError));
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          window.clearTimeout(timeout);
          reject(error ?? new Error("تعذر إنشاء اتصال مباشر بالغرفة."));
        }
      });
    });

    let phase = "realtime_subscribe";
    void (async () => {
      setReady(false);
      setJoinedAt(null);
      setRemovedFromRoom(false);
      setSyncError(null);
      // Password retries call the authoritative join RPC immediately; do not wait for a new realtime handshake.
      if (passwordAttempt === 0) await waitForSubscription();
      phase = "join_room";
      const result = await supabase.rpc("join_room", { p_room_id: roomId, p_password: password });
      const joinPayload = result.data as { ok?: boolean; error?: string } | null;
      const returnedError = String(joinPayload?.error ?? "");
      if (result.error || returnedError || joinPayload?.ok === false || !joinPayload?.ok) {
        const message = result.error?.message ?? (returnedError || "تعذر تأكيد دخول الغرفة من الخادم.");
        if (message.includes("ROOM_PASSWORD_REQUIRED") || message.includes("ROOM_PASSWORD_INVALID") || message.includes("ROOM_PASSWORD_RATE_LIMIT")) {
          setPasswordRequired(true);
          setPasswordError(message.includes("ROOM_PASSWORD_INVALID") ? "كلمة المرور غير صحيحة" : message.includes("ROOM_PASSWORD_RATE_LIMIT") ? "تم إيقاف المحاولات 5 دقائق بعد 5 كلمات مرور خاطئة." : null);
          setReady(false);
          return;
        }
        throw new Error(roomDiagnostic(result.error ?? new Error(message), "join_room"));
      }
      setPasswordRequired(false);
      setPasswordError(null);
      // The join RPC is the authoritative password check. Open the room immediately
      // after it succeeds; presence, visit history and the heavier room snapshot
      // must never hold the user on the password screen.
      setJoinedAt(new Date().toISOString());
      joinedRoom = true;
      setReady(true);
      heartbeat = window.setInterval(() => { if (active) void pulseRoom(); }, 15000);
      // Realtime delivers immediate roster changes; keep a slower fallback poll
      // only for missed mobile/background events to reduce repeated database reads.
      rosterRefreshTimer = window.setInterval(() => {
        if (active) scheduleRosterRefresh();
      }, 60000);
      phase = "room_background_initialization";
      void (async () => {
        const [visit] = await Promise.all([
          (supabase as any).rpc("record_room_visit", { p_room_id: roomId }),
          pulseRoom(),
          refresh(),
          refreshGiftStats().catch((error) => console.warn("Room gift totals could not be loaded", error)),
        ]);
        if (visit?.error) console.warn("Room visit history could not be recorded", visit.error);
      })().catch((error) => console.warn("Room background initialization failed", error));
    })().catch((error) => {
      if (active) {
        const message = error instanceof Error ? error.message : "";
        const returnedPayload = (error as { data?: { error?: string; ok?: boolean } })?.data;
        const returnedError = String(returnedPayload?.error ?? "");
        const passwordFailure = message + " " + returnedError;
        if (passwordFailure.includes("ROOM_PASSWORD_REQUIRED") || passwordFailure.includes("ROOM_PASSWORD_INVALID") || passwordFailure.includes("ROOM_PASSWORD_RATE_LIMIT")) {
          setPasswordRequired(true);
          setPasswordError(passwordFailure.includes("ROOM_PASSWORD_INVALID") ? "كلمة المرور غير صحيحة" : passwordFailure.includes("ROOM_PASSWORD_RATE_LIMIT") ? "تم إيقاف المحاولات 5 دقائق بعد 5 كلمات مرور خاطئة." : null);
          setReady(false);
          return;
        }
        setReady(false);
        setPasswordRequired(false);
        setPasswordError(null);
        setSyncError(message.includes("المرحلة:") ? message : roomDiagnostic(error, phase));
        console.error("Room sync initialization failed", { phase, roomId, code: (error as any)?.code, message, error });
      }
    });

    return () => {
      active = false;
      if (heartbeat !== undefined) window.clearInterval(heartbeat);
      if (rosterRefreshTimer !== undefined) window.clearInterval(rosterRefreshTimer);
      if (rosterDebounceTimer !== undefined) window.clearTimeout(rosterDebounceTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      void supabase.removeChannel(channel);
      if (joinedRoom) void supabase.rpc("leave_room", { p_room_id: roomId });
    };
  }, [roomId, userId, password, passwordAttempt, refresh, refreshGiftStats, refreshRoster]);

  const sendMessage = useCallback(async (text: string) => {
    const clean = text.trim().slice(0, 200);
    if (!clean) return;
    const { data, error } = await supabase.from("chat_messages")
      .insert({ room_id: roomId, sender_id: userId, message_type: "text", body: clean })
      .select("id,sender_id,body,created_at").single();
    if (error) throw error;
    const message = {
      id: data.id,
      senderId: data.sender_id,
      text: data.body ?? clean,
      senderName: members.find((member) => member.uid === userId)?.name ?? "مستخدم",
      createdAt: data.created_at,
    };
    setMessages((current) => [...current.filter((item) => item.id !== message.id), message].slice(-100));
  }, [roomId, userId, members]);

  const take = useCallback(async (seatNumber: number) => {
    const { error } = await supabase.rpc("set_room_seat", { p_room_id: roomId, p_seat_number: seatNumber, p_user_id: userId, p_seat_status: "occupied" });
    if (error) throw error;
    // Reflect the confirmed seat change immediately; reload the full room snapshot in the background.
    setSeats((current) => current.map((seat) => {
      if (seat.user_id === userId) return { ...seat, user_id: null, seat_status: "available", mic_enabled: false };
      if (seat.seat_number === seatNumber) return { ...seat, user_id: userId, seat_status: "occupied", mic_enabled: false };
      return seat;
    }));
    setMembers((current) => current.map((member) => member.uid === userId ? { ...member, seat: seatNumber + 1 } : member));
    // The confirmed seat row is reflected locally; the Realtime subscription
    // and the following mic-state RPC will refresh authoritative state. Avoid
    // a stale read racing the immediate microphone activation.
  }, [roomId, userId]);

  const inviteToSeat = useCallback(async (targetUserId: string, seatNumber: number) => {
    const { error } = await supabase.rpc("set_room_seat", {
      p_room_id: roomId,
      p_seat_number: seatNumber,
      p_user_id: targetUserId,
      p_seat_status: "occupied",
    });
    if (error) throw error;
    setSeats((rows) => rows.map((seat) => seat.seat_number === seatNumber
      ? { ...seat, user_id: targetUserId, seat_status: "occupied", mic_enabled: false }
      : seat));
    setMembers((rows) => rows.map((member) => member.uid === targetUserId
      ? { ...member, seat: seatNumber + 1 }
      : member));
    void refresh().catch((refreshError) => console.warn("Invited member seated; room refresh failed", refreshError));
  }, [roomId, refresh]);

  const moveToSeat = useCallback(async (seatNumber: number) => {
    const current = seats.find((seat) => seat.user_id === userId);
    if (current?.seat_number === seatNumber) return;
    if (current) {
      const { error } = await supabase.rpc("set_room_seat", {
        p_room_id: roomId,
        p_seat_number: current.seat_number,
        p_user_id: null,
        p_seat_status: "available",
      });
      if (error) throw error;
    }
    const { error } = await supabase.rpc("set_room_seat", {
      p_room_id: roomId,
      p_seat_number: seatNumber,
      p_user_id: userId,
      p_seat_status: "occupied",
    });
    if (error) {
      if (current) {
        await supabase.rpc("set_room_seat", {
          p_room_id: roomId,
          p_seat_number: current.seat_number,
          p_user_id: userId,
          p_seat_status: current.seat_status,
        });
      }
      throw error;
    }
    if (current?.mic_enabled) {
      const micResult = await supabase.rpc("set_room_seat_mic", { p_room_id: roomId, p_enabled: true });
      if (micResult.error) throw micResult.error;
    }
    setSeats((rows) => rows.map((seat) => {
      if (seat.user_id === userId) return { ...seat, user_id: null, seat_status: "available", mic_enabled: false };
      if (seat.seat_number === seatNumber) return { ...seat, user_id: userId, seat_status: "occupied", mic_enabled: !!current?.mic_enabled };
      return seat;
    }));
    setMembers((rows) => rows.map((member) => member.uid === userId ? { ...member, seat: seatNumber + 1 } : member));
    void refresh().catch((refreshError) => console.warn("Seat moved; room refresh failed", refreshError));
  }, [roomId, userId, seats, refresh]);

  const leaveSeat = useCallback(async () => {
    const current = seats.find((s) => s.user_id === userId);
    if (!current) return;
    if (current.mic_enabled && current.seat_status !== "muted") {
      const micResult = await supabase.rpc("set_room_seat_mic", { p_room_id: roomId, p_enabled: false });
      if (micResult.error) throw micResult.error;
    }
    const { error } = await supabase.rpc("set_room_seat", { p_room_id: roomId, p_seat_number: current.seat_number, p_user_id: null, p_seat_status: "available" });
    if (error) throw error;
    setSeats((rows) => rows.map((seat) => seat.user_id === userId ? { ...seat, user_id: null, seat_status: "available", mic_enabled: false } : seat));
    setMembers((rows) => rows.map((member) => member.uid === userId ? { ...member, seat: 0 } : member));
    void refresh().catch((refreshError) => console.warn("Seat left; room refresh failed", refreshError));
  }, [roomId, userId, seats, refresh]);

  const setMicEnabled = useCallback(async (enabled: boolean) => {
    const { error } = await supabase.rpc("set_room_seat_mic", { p_room_id: roomId, p_enabled: enabled });
    if (error) throw error;
    setSeats((rows) => rows.map((seat) => seat.user_id === userId ? { ...seat, mic_enabled: enabled } : seat));
    void refresh().catch((refreshError) => console.warn("Mic state saved; room refresh failed", refreshError));
  }, [roomId, userId, refresh]);

  const guests = useMemo(() => members, [members]);
  return { seats, guests, giftRecipientIds, admins, banned, bannedMembers, room, messages, joinedAt, giftEvents, giftStats, ready, removedFromRoom, syncError, passwordRequired, passwordError, take, inviteToSeat, moveToSeat, leaveSeat, setMicEnabled, sendMessage, refresh, refreshRoster };
}
