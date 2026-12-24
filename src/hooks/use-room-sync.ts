import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Guest } from "@/components/room/data";

type SeatRow = { seat_number: number; user_id: string | null; seat_status: string; mic_enabled: boolean };
type ChatRow = { id: string; sender_id: string; body: string | null; created_at: string; profiles?: { display_name: string | null } | { display_name: string | null }[] | null };

export function useRoomSync(roomId: string, userId: string) {
  const [seats, setSeats] = useState<SeatRow[]>([]);
  const [members, setMembers] = useState<Guest[]>([]);
  const [ready, setReady] = useState(false);
  const [messages, setMessages] = useState<{ id: string; senderId: string; text: string; senderName: string; createdAt: string }[]>([]);

  const refresh = useCallback(async () => {
    const [seatResult, memberResult, chatResult] = await Promise.all([
      supabase.from("room_seats").select("seat_number,user_id,seat_status,mic_enabled").eq("room_id", roomId).order("seat_number"),
      supabase.from("room_members").select("user_id,profiles!room_members_user_id_fkey(id,display_name,avatar_url,vip,public_id,gift_value)").eq("room_id", roomId),
      supabase.from("chat_messages").select("id,sender_id,body,created_at,profiles!chat_messages_sender_id_fkey(display_name)").eq("room_id", roomId).eq("message_type", "text").is("deleted_at", null).order("created_at", { ascending: true }).limit(100),
    ]);
    if (seatResult.error) throw seatResult.error;
    if (memberResult.error) throw memberResult.error;
    if (chatResult.error) throw chatResult.error;
    const rows = (memberResult.data ?? []).flatMap((m: any) => {
      const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      return p ? [{ seat: 0, uid: p.id, name: p.display_name || "مستخدم", img: p.avatar_url || "", vip: p.vip || 0, wealth: 0, city: "", gifts: p.gift_value || 0, fans: 0 }] : [];
    });
    setSeats((seatResult.data ?? []) as SeatRow[]);
    setMembers(rows);
    const chatRows = (chatResult.data ?? []) as unknown as ChatRow[];
    setMessages(chatRows.map((row) => {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      return {
        id: row.id,
        senderId: row.sender_id,
        text: row.body ?? "",
        senderName: profile?.display_name || "مستخدم",
        createdAt: row.created_at,
      };
    }));
  }, [roomId]);

  useEffect(() => {
    if (!roomId || !userId) return;
    let active = true;
    const channel = supabase.channel(`room-state:${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "room_seats", filter: `room_id=eq.${roomId}` }, () => { if (active) void refresh(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "room_members", filter: `room_id=eq.${roomId}` }, () => { if (active) void refresh(); })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` }, () => { if (active) void refresh(); });
    void (async () => {
      const joined = await supabase.rpc("join_room", { p_room_id: roomId });
      if (joined.error) throw joined.error;
      await refresh();
      if (active) setReady(true);
      await channel.subscribe();
    })().catch((error) => console.error("Room sync initialization failed", error));
    const heartbeat = window.setInterval(() => { void supabase.rpc("heartbeat_room", { p_room_id: roomId }); }, 30000);
    return () => {
      active = false;
      window.clearInterval(heartbeat);
      void supabase.removeChannel(channel);
      void supabase.rpc("leave_room", { p_room_id: roomId });
    };
  }, [roomId, userId, refresh]);

  const sendMessage = useCallback(async (text: string) => {
    const { error } = await supabase.from("chat_messages").insert({ room_id: roomId, sender_id: userId, message_type: "text", body: text.trim().slice(0, 200) });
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

  const guests = useMemo(() => members.map((m) => {
    const seat = seats.find((item) => item.user_id === m.uid);
    return { ...m, seat: seat?.seat_number ?? 0 };
  }), [members, seats]);
  return { seats, guests, messages, ready, take, leaveSeat, setMicEnabled, sendMessage, refresh };
}
