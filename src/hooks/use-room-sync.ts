import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Guest } from "@/components/room/data";

type SeatRow = { seat_number: number; user_id: string | null; seat_status: string; mic_enabled: boolean };
type FamilyRow = { id: string; name: string; badge: string | null; logo_url: string | null };
type RoomRow = { id: string; owner_id: string; name: string | null; title: string | null; description: string | null; notice: string | null; cover_url: string | null; cover: string | null; background_url: string | null; country: string | null; room_uid: number | null; room_type: "public" | "private"; mode_id: string; seat_count: number; status: "active" | "closed"; updated_at: string };
type ChatRow = { id: string; sender_id: string; body: string | null; created_at: string };
type GiftEventRow = { id: string; sender_id: string; receiver_id: string; catalog_id: string; gift_name: string; quantity: number; total_price: number; created_at: string };
type RoomGiftEvent = { id: string; senderId: string; receiverId: string; catalogId: string; giftName: string; quantity: number; totalPrice: number; createdAt: string; senderName: string; receiverName: string };
type RoomMessage = { id: string; senderId: string; text: string; senderName: string; createdAt: string };

export function useRoomSync(roomId: string, userId: string, password: string | null = null) {
  const [seats, setSeats] = useState<SeatRow[]>([]);
  const [members, setMembers] = useState<Guest[]>([]);
  const [admins, setAdmins] = useState<string[]>([]);
  const [banned, setBanned] = useState<string[]>([]);
  const [bannedMembers, setBannedMembers] = useState<{ id: string; name: string; img: string }[]>([]);
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [ready, setReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [giftEvents, setGiftEvents] = useState<RoomGiftEvent[]>([]);

  const refresh = useCallback(async () => {
    const [seatResult, memberResult, chatResult, moderatorResult, banResult, roomResult, giftResult] = await Promise.all([
      supabase.from("room_seats").select("seat_number,user_id,seat_status,mic_enabled").eq("room_id", roomId).order("seat_number"),
      supabase.from("room_members").select("user_id,role").eq("room_id", roomId),
      supabase.from("chat_messages").select("id,sender_id,body,created_at").eq("room_id", roomId).eq("message_type", "text").is("deleted_at", null).order("created_at", { ascending: true }).limit(100),
      supabase.from("room_moderators").select("user_id").eq("room_id", roomId),
      supabase.from("room_bans").select("user_id").eq("room_id", roomId),
      (supabase as any).from("rooms").select("id,owner_id,name,title,description,notice,cover_url,cover,background_url,country,room_uid,room_type,mode_id,seat_count,status,updated_at").eq("id", roomId).single(),
      supabase.from("room_gift_events").select("id,sender_id,receiver_id,catalog_id,gift_name,quantity,total_price,created_at").eq("room_id", roomId).order("created_at", { ascending: false }).limit(20),
    ]);
    if (seatResult.error) throw seatResult.error;
    if (memberResult.error) throw memberResult.error;
    if (chatResult.error) throw chatResult.error;
    if (moderatorResult.error) throw moderatorResult.error;
    if (banResult.error) throw banResult.error;
    if (roomResult.error) throw roomResult.error;
    if (giftResult.error) throw giftResult.error;

    const roomData = roomResult.data as RoomRow;
    const configuredSeatCount = Math.max(1, Math.min(20, Number(roomData.seat_count ?? 20)));
    const seatRows = ((seatResult.data ?? []) as SeatRow[]).filter((seat) => seat.seat_number < configuredSeatCount);
    const chatRows = (chatResult.data ?? []) as ChatRow[];
    const giftRows = (giftResult.data ?? []) as GiftEventRow[];
    const memberRows = memberResult.data ?? [];
    const moderatorIds = new Set((moderatorResult.data ?? []).map((row) => row.user_id));
    setAdmins(memberRows.filter((member) => member.role === "admin" || moderatorIds.has(member.user_id)).map((member) => member.user_id));
    const bannedIds = (banResult.data ?? []).map((row) => row.user_id);
    setBanned(bannedIds);
    const bannedProfiles = bannedIds.length
      ? await supabase.from("profiles").select("id,display_name,name,avatar_url,avatar").in("id", bannedIds)
      : { data: [], error: null };
    if (bannedProfiles.error) throw bannedProfiles.error;
    setBannedMembers((bannedProfiles.data ?? []).map((profile) => ({ id: profile.id, name: profile.display_name || profile.name || "مستخدم", img: profile.avatar_url || profile.avatar || "" })));
    setRoom(roomData);
    const profileIds = [...new Set([
      ...memberRows.map((member) => member.user_id),
      ...chatRows.map((message) => message.sender_id),
      ...giftRows.flatMap((event) => [event.sender_id, event.receiver_id]),
    ])];
    const [profileRows, vipRows, familyRows] = profileIds.length
      ? await Promise.all([
          supabase.from("profiles").select("id,display_name,name,avatar_url,avatar,vip,level,gift_value,uid").in("id", profileIds),
          supabase.from("user_vip").select("user_id,level,expires_at").in("user_id", profileIds).gt("expires_at", new Date().toISOString()).order("expires_at", { ascending: false }),
          (supabase as any).from("family_members").select("user_id,family:families!family_members_family_id_fkey(id,name,badge,logo_url)").in("user_id", profileIds),
        ])
      : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
    if (profileRows.error) throw profileRows.error;
    if (vipRows.error) throw vipRows.error;
    const profiles = new Map((profileRows.data ?? []).map((profile) => [profile.id, profile]));
    const activeVipByUser = new Map<string, number>();
    for (const row of vipRows.data ?? []) {
      const level = Math.max(0, Math.min(10, Number(row.level) || 0));
      activeVipByUser.set(row.user_id, Math.max(activeVipByUser.get(row.user_id) ?? 0, level));
    }
    const familyByUser = new Map<string, FamilyRow>();
    if (!familyRows.error) {
      for (const row of familyRows.data ?? []) {
        if (row.family) familyByUser.set(row.user_id, row.family as FamilyRow);
      }
    }

    const rows = memberRows.flatMap((m) => {
      const p = profiles.get(m.user_id);
      if (!p) return [];
      const occupiedSeat = seatRows.find((seat) => seat.user_id === m.user_id);
      return [{
        seat: occupiedSeat ? occupiedSeat.seat_number + 1 : 0,
        uid: m.user_id,
        publicId: String(p.uid ?? ""),
        name: p.display_name || p.name || "مستخدم",
        img: p.avatar_url || p.avatar || "",
        vip: activeVipByUser.get(m.user_id) ?? 0,
        level: Math.max(1, Math.min(100, Number(p.level ?? 1) || 1)),
        wealth: p.gift_value || 0,
        city: "",
        gifts: p.gift_value || 0,
        fans: 0,
        family: familyByUser.get(m.user_id) ?? null,
      }];
    });
    setSeats(seatRows);
    setMembers(rows);
    setMessages(chatRows.map((row) => {
      const profile = profiles.get(row.sender_id);
      return { id: row.id, senderId: row.sender_id, text: row.body ?? "", senderName: profile?.display_name || profile?.name || "مستخدم", createdAt: row.created_at };
    }));
    setGiftEvents(giftRows.reverse().map((row) => ({
      id: row.id,
      senderId: row.sender_id,
      receiverId: row.receiver_id,
      catalogId: row.catalog_id,
      giftName: row.gift_name,
      quantity: row.quantity,
      totalPrice: Number(row.total_price ?? 0),
      createdAt: row.created_at,
      senderName: profiles.get(row.sender_id)?.display_name || profiles.get(row.sender_id)?.name || "مستخدم",
      receiverName: profiles.get(row.receiver_id)?.display_name || profiles.get(row.receiver_id)?.name || "مستخدم",
    })));
  }, [roomId]);

  useEffect(() => {
    if (!roomId || !userId) return;
    let active = true;
    let joinedRoom = false;
    let heartbeat: number | undefined;
    const channel = supabase.channel(`room-state:${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "room_seats", filter: `room_id=eq.${roomId}` }, () => { if (active) void refresh().catch((e) => setSyncError(e.message)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "room_members", filter: `room_id=eq.${roomId}` }, () => { if (active) void refresh().catch((e) => setSyncError(e.message)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` }, () => { if (active) void refresh().catch((e) => setSyncError(e.message)); })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "room_gift_events", filter: `room_id=eq.${roomId}` }, () => { if (active) void refresh().catch((e) => setSyncError(e.message)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "room_moderators", filter: `room_id=eq.${roomId}` }, () => { if (active) void refresh().catch((e) => setSyncError(e.message)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "room_bans", filter: `room_id=eq.${roomId}` }, () => { if (active) void refresh().catch((e) => setSyncError(e.message)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` }, () => { if (active) void refresh().catch((e) => setSyncError(e.message)); });

    const waitForSubscription = () => new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error("انتهت مهلة الاتصال المباشر بالغرفة. تحقق من اتصال الإنترنت ثم أعد المحاولة.")), 15000);
      channel.subscribe((status, error) => {
        if (status === "SUBSCRIBED") { window.clearTimeout(timeout); resolve(); }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          window.clearTimeout(timeout);
          reject(error ?? new Error("تعذر إنشاء اتصال مباشر بالغرفة."));
        }
      });
    });

    void (async () => {
      setReady(false);
      setSyncError(null);
      await waitForSubscription();
      const result = await supabase.rpc("join_room", { p_room_id: roomId, p_password: password });
      if (result.error) {
        const message = result.error.message ?? "";
        if (message.includes("ROOM_PASSWORD_REQUIRED") || message.includes("ROOM_PASSWORD_INVALID") || message.includes("ROOM_PASSWORD_RATE_LIMIT")) {
          setPasswordRequired(true);
          setPasswordError(message.includes("ROOM_PASSWORD_INVALID") ? "كلمة المرور غير صحيحة" : message.includes("ROOM_PASSWORD_RATE_LIMIT") ? "محاولات كثيرة. انتظر 10 دقائق ثم حاول مرة أخرى." : null);
          setReady(false);
          return;
        }
        throw result.error;
      }
      setPasswordRequired(false);
      setPasswordError(null);
      joinedRoom = true;
      await refresh();
      if (!active) return;
      setReady(true);
      heartbeat = window.setInterval(async () => {
        const beat = await supabase.rpc("heartbeat_room", { p_room_id: roomId });
        if (beat.error && active) setSyncError(beat.error.message);
      }, 25000);
    })().catch((error) => {
      if (active) {
        const message = error instanceof Error ? error.message : "";
        if (message.includes("ROOM_PASSWORD_REQUIRED") || message.includes("ROOM_PASSWORD_INVALID") || message.includes("ROOM_PASSWORD_RATE_LIMIT")) {
          setPasswordRequired(true);
          setPasswordError(message.includes("ROOM_PASSWORD_INVALID") ? "كلمة المرور غير صحيحة" : message.includes("ROOM_PASSWORD_RATE_LIMIT") ? "محاولات كثيرة. انتظر 10 دقائق ثم حاول مرة أخرى." : null);
          setReady(false);
          return;
        }
        setReady(false);
        setPasswordRequired(false);
        setPasswordError(null);
        setSyncError(message || "تعذر دخول الغرفة ومزامنة بياناتها.");
        console.error("Room sync initialization failed", error);
      }
    });

    return () => {
      active = false;
      if (heartbeat !== undefined) window.clearInterval(heartbeat);
      void supabase.removeChannel(channel);
      if (joinedRoom) void supabase.rpc("leave_room", { p_room_id: roomId });
    };
  }, [roomId, userId, password, refresh]);

  const memberAccountIds = useMemo(
    () => [...new Set(members.map((member) => member.uid).filter(Boolean))].sort().join(","),
    [members],
  );
  const memberFamilyIds = useMemo(
    () => [...new Set(members.map((member) => member.family?.id).filter((id): id is string => !!id))].sort().join(","),
    [members],
  );

  useEffect(() => {
    if (!roomId || !memberAccountIds) return;
    const accountFilter = `user_id=in.(${memberAccountIds})`;
    let channel = supabase.channel(`room-account-state:${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_vip", filter: accountFilter }, () => { void refresh().catch((e) => setSyncError(e.message)); })
      .on("postgres_changes", { event: "*", schema: "public", table: "family_members", filter: accountFilter }, () => { void refresh().catch((e) => setSyncError(e.message)); });
    if (memberFamilyIds) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table: "families", filter: `id=in.(${memberFamilyIds})` }, () => { void refresh().catch((e) => setSyncError(e.message)); });
    }
    channel.subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [roomId, memberAccountIds, memberFamilyIds, refresh]);

  const sendMessage = useCallback(async (text: string) => {
    const clean = text.trim().slice(0, 200);
    if (!clean) return;
    const { error } = await supabase.from("chat_messages").insert({ room_id: roomId, sender_id: userId, message_type: "text", body: clean });
    if (error) throw error;
    await refresh();
  }, [roomId, userId, refresh]);

  const take = useCallback(async (seatNumber: number) => {
    const { error } = await supabase.rpc("set_room_seat", { p_room_id: roomId, p_seat_number: seatNumber, p_user_id: userId, p_seat_status: "occupied" });
    if (error) throw error;
    await refresh();
  }, [roomId, userId, refresh]);

  const leaveSeat = useCallback(async () => {
    const current = seats.find((s) => s.user_id === userId);
    if (!current) return;
    if (current.seat_status !== "muted") {
      const micResult = await supabase.rpc("set_room_seat_mic", { p_room_id: roomId, p_enabled: false });
      if (micResult.error) throw micResult.error;
    }
    const { error } = await supabase.rpc("set_room_seat", { p_room_id: roomId, p_seat_number: current.seat_number, p_user_id: null, p_seat_status: "available" });
    if (error) throw error;
    await refresh();
  }, [roomId, userId, seats, refresh]);

  const setMicEnabled = useCallback(async (enabled: boolean) => {
    const { error } = await supabase.rpc("set_room_seat_mic", { p_room_id: roomId, p_enabled: enabled });
    if (error) throw error;
    await refresh();
  }, [roomId, refresh]);

  const guests = useMemo(() => members, [members]);
  return { seats, guests, admins, banned, bannedMembers, room, messages, giftEvents, ready, syncError, passwordRequired, passwordError, take, leaveSeat, setMicEnabled, sendMessage, refresh };
}
