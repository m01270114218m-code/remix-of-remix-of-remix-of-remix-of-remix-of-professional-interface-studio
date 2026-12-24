import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Room } from "@/components/room/Room";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchCoinBalance, fetchProfile } from "@/lib/rooms-data";
import { supabase } from "@/integrations/supabase/client";
import type { RoomIdentity } from "@/components/room/data";

export const Route = createFileRoute("/room/$roomId")({ component: VoiceRoomRoute });

function VoiceRoomRoute() {
  const { roomId } = Route.useParams();
  const { user, loading } = useAuthUser();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) return;
    const channel = supabase.channel(`account-live:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: `id=eq.${user.id}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "wallets", filter: `user_id=eq.${user.id}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ["wallet", user.id] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user?.id, queryClient]);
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

  if (loading || (user && (room.isPending || profile.isPending || wallet.isPending))) {
    return <div className="flex h-dvh items-center justify-center bg-stage text-ink">جارٍ فتح الغرفة…</div>;
  }
  if (!user) return <div className="flex h-dvh items-center justify-center bg-stage text-ink"><Link to="/auth" className="btn-gold rounded-full px-6 py-3">سجّل الدخول لدخول الغرفة</Link></div>;
  if (room.isError || !room.data || !profile.data) return <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-stage text-ink"><p>الغرفة غير متاحة أو لم يعد لديك إذن بدخولها.</p><Link to="/" className="btn-gold rounded-full px-6 py-3">العودة للغرف</Link></div>;

  const identity: RoomIdentity = {
    name: profile.data.display_name ?? "مستخدم",
    uid: String(profile.data.public_id ?? user.id),
    avatarUrl: profile.data.avatar_url ?? "",
    vip: 0,
    wealth: 0,
    city: "",
    gifts: 0,
    fans: 0,
    coins: wallet.data ?? 0,
    roomName: room.data.name,
  };
  return <div className="voice-room min-h-dvh"><Room roomId={roomId} user={identity} authUserId={user.id} /></div>;
}
