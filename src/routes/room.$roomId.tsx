import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Room } from "@/components/room/Room";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchCoinBalance, fetchProfile, fetchVip, fetchMyFamily, keys } from "@/lib/rooms-data";
import { supabase } from "@/integrations/supabase/client";
import type { RoomIdentity } from "@/components/room/data";

export const Route = createFileRoute("/room/$roomId")({ component: VoiceRoomRoute });

function VoiceRoomRoute() {
  const { roomId } = Route.useParams();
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
  const vip = useQuery({ queryKey: keys.vip(user?.id ?? ""), queryFn: () => fetchVip(user!.id), enabled: !!user, staleTime: 30_000 });
  const family = useQuery({ queryKey: keys.myFamily(user?.id ?? ""), queryFn: () => fetchMyFamily(user!.id), enabled: !!user, staleTime: 30_000 });
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) return;
    let channel = supabase.channel(`room-account-sync:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_vip", filter: `user_id=eq.${user.id}` }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.vip(user.id) });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "family_members", filter: `user_id=eq.${user.id}` }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.myFamily(user.id) });
      });
    if (family.data?.id) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table: "families", filter: `id=eq.${family.data.id}` }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.myFamily(user.id) });
      });
    }
    channel.subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user?.id, family.data?.id, queryClient]);

  if (loading || (user && (room.isPending || profile.isPending || wallet.isPending || vip.isPending || family.isPending))) {
    return <div className="flex h-dvh items-center justify-center bg-stage text-ink">جارٍ فتح الغرفة…</div>;
  }
  if (!user) return <div className="flex h-dvh items-center justify-center bg-stage text-ink"><Link to="/auth" className="btn-gold rounded-full px-6 py-3">سجّل الدخول لدخول الغرفة</Link></div>;
  if (room.isError || !room.data || !profile.data) return <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-stage text-ink"><p>الغرفة غير متاحة أو لم يعد لديك إذن بدخولها.</p><Link to="/" className="btn-gold rounded-full px-6 py-3">العودة للغرف</Link></div>;

  const identity: RoomIdentity = {
    name: profile.data.display_name ?? profile.data.name ?? "مستخدم",
    // public_id is the human-facing ID; auth UUID remains the internal identity.
    uid: String(profile.data.uid ?? user.id),
    avatarUrl: profile.data.avatar_url ?? profile.data.avatar ?? "",
    vip: Number(vip.data?.level ?? 0),
    level: Math.max(1, Math.min(100, Number(profile.data.level ?? 1) || 1)),
    wealth: Number(profile.data.gift_value ?? 0),
    city: profile.data.location ?? profile.data.country ?? "",
    gifts: Number(profile.data.gift_value ?? 0),
    fans: 0,
    coins: wallet.data ?? 0,
    roomName: room.data.name,
    family: family.data ?? null,
  };
  return <div className="voice-room min-h-dvh"><Room roomId={roomId} user={identity} authUserId={user.id} roomOwnerId={room.data.owner_id} onExitRoom={() => void navigate({ to: "/" })} /></div>;
}
