import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Room } from "@/components/room/Room";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchCoinBalance, fetchProfile, fetchSentGiftWealth } from "@/lib/rooms-data";
import { supabase } from "@/integrations/supabase/client";
import type { RoomIdentity } from "@/components/room/data";
import { wealthLevel } from "@/lib/wealth-catalog";

export const Route = createFileRoute("/room/$roomId")({ component: VoiceRoomRoute });

function VoiceRoomRoute() {
  const { roomId } = Route.useParams();
  const [minimized, setMinimized] = useState(false);
  const [miniPosition, setMiniPosition] = useState({ x: 12, y: 12 });
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; left: number; top: number; moved: boolean } | null>(null);
  const suppressMiniClick = useRef(false);
  useEffect(() => {
    if (minimized) setMiniPosition({ x: Math.max(8, window.innerWidth - 100), y: Math.max(8, window.innerHeight - 112) });
  }, [minimized]);
  const navigate = useNavigate();
  const { user, loading } = useAuthUser();
  const queryClient = useQueryClient();
  const room = useQuery({
    queryKey: ["voice-room-record", roomId],
    queryFn: async () => {
      const { data, error } = await supabase.from("rooms").select("id,name,title,owner_id,cover_url,cover,background_url,room_type,updated_at").eq("id", roomId).single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
    refetchInterval: user?.id ? 30_000 : false,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase.channel("room-cover-sync:" + roomId)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: "id=eq." + roomId }, () => {
        void queryClient.invalidateQueries({ queryKey: ["voice-room-record", roomId] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient, roomId, user?.id]);
  const profile = useQuery({ queryKey: ["profile", user?.id], queryFn: () => fetchProfile(user!.id), enabled: !!user });
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase.channel("room-game-profile:" + user.id)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: "id=eq." + user.id }, () => {
        void queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient, user?.id]);
  const wallet = useQuery({ queryKey: ["wallet", user?.id], queryFn: () => fetchCoinBalance(user!.id), enabled: !!user });
  const sentWealth = useQuery({ queryKey: ["wealth-sent", user?.id], queryFn: () => fetchSentGiftWealth(user!.id), enabled: !!user, refetchInterval: 30_000 });

  if (loading || (user && (room.isPending || profile.isPending || wallet.isPending || sentWealth.isPending))) {
    return <div className="flex h-dvh items-center justify-center bg-stage text-ink">جارٍ فتح الغرفة…</div>;
  }
  if (!user) return <div className="flex h-dvh items-center justify-center bg-stage text-ink"><Link to="/auth" className="btn-gold rounded-full px-6 py-3">سجّل الدخول لدخول الغرفة</Link></div>;
  if (room.isError || !room.data || !profile.data) return <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-stage text-ink"><p>تعذّر تحميل بيانات الغرفة. أعد المحاولة أو ارجع إلى قائمة الغرف.</p><Link to="/" className="btn-gold rounded-full px-6 py-3">العودة للغرف</Link></div>;

  const identity: RoomIdentity = {
    name: profile.data.display_name ?? profile.data.name ?? "مستخدم",
    // public_id is the human-facing ID; auth UUID remains the internal identity.
    uid: String(profile.data.uid ?? user.id),
    avatarUrl: profile.data.avatar_url ?? profile.data.avatar ?? "",
    vip: 0,
    wealth: wealthLevel(Number(profile.data.gift_value ?? 0)),
    city: profile.data.location ?? profile.data.country ?? "",
    gifts: Number(sentWealth.data ?? 0),
    fans: 0,
    coins: wallet.data ?? 0,
    roomName: room.data.name,
  };
  const exitRoom = () => { setMinimized(false); void navigate({ to: "/" }); };
  return (
    <div
      className={minimized ? "fixed z-[300] size-[84px] overflow-visible rounded-full border-2 border-amber-300 bg-black shadow-[0_5px_22px_rgba(0,0,0,.55)]" : "voice-room min-h-dvh"}
      style={minimized ? { left: miniPosition.x, top: miniPosition.y, touchAction: "none" } : undefined}
    >
      <Room roomId={roomId} user={identity} authUserId={user.id} roomOwnerId={room.data.owner_id} isMinimized={minimized} onMinimize={() => setMinimized(true)} onExitRoom={exitRoom} />
      {minimized ? (
        <>
          <button
            type="button"
            aria-label="تكبير الغرفة"
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, left: miniPosition.x, top: miniPosition.y, moved: false };
              suppressMiniClick.current = false;
            }}
            onPointerMove={(event) => {
              const drag = dragRef.current;
              if (!drag || drag.pointerId !== event.pointerId) return;
              if (Math.abs(event.clientX - drag.startX) + Math.abs(event.clientY - drag.startY) > 6) drag.moved = true;
              setMiniPosition({
                x: Math.max(4, Math.min(window.innerWidth - 88, drag.left + event.clientX - drag.startX)),
                y: Math.max(4, Math.min(window.innerHeight - 88, drag.top + event.clientY - drag.startY)),
              });
            }}
            onPointerUp={(event) => {
              if (dragRef.current?.pointerId === event.pointerId) {
                suppressMiniClick.current = dragRef.current.moved;
                dragRef.current = null;
              }
            }}
            onClick={() => {
              if (suppressMiniClick.current) { suppressMiniClick.current = false; return; }
              setMinimized(false);
            }}
            onPointerCancel={() => { dragRef.current = null; }}
            className="absolute inset-0 z-[302] grid size-full place-items-center overflow-hidden rounded-full bg-black"
          >
            {room.data.cover_url || room.data.cover
              ? <img src={room.data.cover_url || room.data.cover || ""} alt={room.data.name || room.data.title || "الغرفة"} className="size-full object-cover" />
              : <span className="text-3xl">🎙️</span>}
            <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/60 px-1 py-1 text-center text-[9px] font-bold text-white">{room.data.name || room.data.title || "الغرفة"}</span>
          </button>
          <button type="button" aria-label="إغلاق الغرفة" onPointerDown={(event) => event.stopPropagation()} onClick={exitRoom} className="absolute -right-1 -top-1 z-[304] grid size-7 place-items-center rounded-full border-2 border-black bg-red-600 text-lg font-black leading-none text-white shadow-lg">×</button>
        </>
      ) : null}
    </div>
  );
}
