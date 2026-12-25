import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Room } from "@/components/room/Room";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchCoinBalance, fetchProfile, fetchSentGiftWealth } from "@/lib/rooms-data";
import { useVipLevel } from "@/hooks/use-wallet";
import { supabase } from "@/integrations/supabase/client";
import type { RoomIdentity } from "@/components/room/data";
import { wealthLevel } from "@/lib/wealth-catalog";

export const Route = createFileRoute("/room/$roomId")({ component: VoiceRoomRoute });

function VoiceRoomRoute() {
  const { roomId } = Route.useParams();
  const [minimized, setMinimized] = useState(false);
  const navigate = useNavigate();
  const { user, loading } = useAuthUser();
  const room = useQuery({
    queryKey: ["voice-room-record", roomId],
    queryFn: async () => {
      const { data, error } = await supabase.from("rooms").select("id,name,owner_id").eq("id", roomId).single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });
  const profile = useQuery({ queryKey: ["profile", user?.id], queryFn: () => fetchProfile(user!.id), enabled: !!user });
  const wallet = useQuery({ queryKey: ["wallet", user?.id], queryFn: () => fetchCoinBalance(user!.id), enabled: !!user });
  const sentWealth = useQuery({ queryKey: ["wealth-sent", user?.id], queryFn: () => fetchSentGiftWealth(user!.id), enabled: !!user, refetchInterval: 30_000 });
  const vipLevel = useVipLevel(user?.id);

  if (loading || (user && (room.isPending || profile.isPending || wallet.isPending || sentWealth.isPending))) {
    return <div className="flex h-dvh items-center justify-center bg-stage text-ink">جارٍ فتح الغرفة…</div>;
  }
  if (!user) return <div className="flex h-dvh items-center justify-center bg-stage text-ink"><Link to="/auth" className="btn-gold rounded-full px-6 py-3">سجّل الدخول لدخول الغرفة</Link></div>;
  if (room.isError || !room.data || !profile.data) return <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-stage text-ink"><p>الغرفة غير متاحة أو لم يعد لديك إذن بدخولها.</p><Link to="/" className="btn-gold rounded-full px-6 py-3">العودة للغرف</Link></div>;

  const identity: RoomIdentity = {
    name: profile.data.display_name ?? profile.data.name ?? "مستخدم",
    // public_id is the human-facing ID; auth UUID remains the internal identity.
    uid: String(profile.data.uid ?? user.id),
    avatarUrl: profile.data.avatar_url ?? profile.data.avatar ?? "",
    vip: vipLevel,
    wealth: wealthLevel(Number(sentWealth.data ?? 0)),
    city: profile.data.location ?? profile.data.country ?? "",
    gifts: Number(sentWealth.data ?? 0),
    fans: 0,
    coins: wallet.data ?? 0,
    roomName: room.data.name,
  };
  return <div className={minimized ? "fixed bottom-[calc(env(safe-area-inset-bottom)+12px)] right-3 z-[300] h-[150px] w-[184px] overflow-hidden rounded-2xl border-2 border-amber-400 shadow-2xl" : "voice-room min-h-dvh"}><Room roomId={roomId} user={identity} authUserId={user.id} roomOwnerId={room.data.owner_id} isMinimized={minimized} onMinimize={() => setMinimized(true)} onExitRoom={() => void navigate({ to: "/" })} />{minimized && <button type="button" aria-label="تكبير الغرفة" onClick={() => setMinimized(false)} className="absolute inset-0 z-[301] flex items-start justify-end p-2"><span className="rounded-full bg-black/75 px-3 py-1 text-xs font-bold text-white">تكبير الغرفة</span></button>}</div>;
}
