import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Ban, ChevronLeft, ChevronRight, Copy, Check, Gem, Heart, MessageCircle, Plus, ShieldBan, SquarePen } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useGoBack } from "@/hooks/use-back";

import bg from "@/assets/bg.webp";
import crest from "@/assets/gift-crest.webp";
import defaultAvatar from "@/assets/avatar.jpg.asset.json";
import { AvatarFrame, EmptyPanel, FamilyLogo, Flag, UserBadges, UserDisplayName, type Country } from "@/components/rooms/bits";
import { RoomBadge } from "@/components/messenger-demo-ui";
import { getChatBlockStatus, blockUser as blockChatUser, unblockUser as unblockChatUser } from "@/lib/messenger-demo-store";
import { MomentFeed } from "@/components/rooms/moment-feed";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { useIsAdmin } from "@/hooks/use-admin";
import { useNavigate } from "@tanstack/react-router";
import { useAuthUser } from "@/hooks/use-auth";
import { useFrame } from "@/hooks/use-wallet";
import { wealthLevel } from "@/lib/wealth-catalog";
import { banUser, cpAction, fetchCp, fetchCpPending, sendCp, canBan, canBlock, canFollow, fetchEntries, fetchIsFollowing, fetchUserFollowingCount, followUser, unfollowUser, fetchIsBanned, fetchMyFamily, fetchProfile, fetchProfilePhotos, fetchProfileLiveRoom, fetchUserFollowersCount, keys, unbanUser } from "@/lib/rooms-data";

type View = "moments" | "medals" | "relations";

export const Route = createFileRoute("/profile/$userId")({
  validateSearch: (search: Record<string, unknown>): { view?: View } => {
    const view = search["view"];
    return view === "moments" || view === "medals" || view === "relations" ? { view } : {};
  },
  head: () => ({
    meta: [
      { title: "الملف الشخصي — غرف الصوت" },
      { name: "description", content: "الملف الشخصي للمستخدم: لحظاته، معجبوه ومعلوماته." },
    ],
  }),
  component: ProfilePage,
});

const PROFILE_COUNTRY_FLAGS: Record<string, Country> = { "مصر": "eg", "الجزائر": "dz", "الإمارات": "ae", "الامارات": "ae", "الأردن": "jo", "اليمن": "ye", "السعودية": "sa", "العراق": "iq", "المغرب": "ma", "البحرين": "bh", "السودان": "sd", "الصومال": "so", "الكويت": "kw", "تركيا": "tr", "تونس": "tn", "جزر القمر": "km", "جيبوتي": "dj", "سوريا": "sy", "عُمان": "om", "عمان": "om", "فلسطين": "ps", "قطر": "qa", "لبنان": "lb", "ليبيا": "ly", "موريتانيا": "mr", "EG": "eg", "DZ": "dz", "AE": "ae", "JO": "jo", "YE": "ye", "SA": "sa", "IQ": "iq", "MA": "ma", "BH": "bh", "SD": "sd", "SO": "so", "KW": "kw", "TR": "tr", "TN": "tn", "KM": "km", "DJ": "dj", "SY": "sy", "OM": "om", "PS": "ps", "QA": "qa", "LB": "lb", "LY": "ly", "MR": "mr" };

const views: { label: string; view?: View }[] = [
  { label: "الملف الشخصي" },
  { label: "ميدالية", view: "medals" },
  { label: "اللحظات", view: "moments" },
  { label: "العلاقة", view: "relations" },
];

const cpSlot = "frame-gold size-14 justify-self-end rounded-full p-[2.5px] shadow-md";
const cpPlus = "grid size-full place-items-center rounded-full bg-female text-on-media";

function ProfilePage() {
  const goBack = useGoBack();
  const { userId } = Route.useParams();
  const { view } = Route.useSearch();
  const { user } = useAuthUser();
  const queryClient = useQueryClient();
  // The profile route is opened from room cards with numeric UID and from the account tab with auth UUID.
  const profile = useQuery({ queryKey: keys.profile(userId), queryFn: () => fetchProfile(userId) });
  const profileId = profile.data?.id ?? (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId) ? userId : "");
  useEffect(() => {
    if (!profileId) return;
    const channel = supabase.channel("profile-live:" + profileId)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: "id=eq." + profileId }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.profile(userId) });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [profileId, queryClient, userId]);
  useEffect(() => {
    if (!profileId) return;
    const channel = supabase.channel("profile-photos-live:" + profileId)
      .on("postgres_changes", { event: "*", schema: "public", table: "profile_photos", filter: "user_id=eq." + profileId }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.photos(userId) });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [profileId, queryClient, userId]);
  const own = !!user?.id && user.id === profileId;
  const liveRoom = useQuery({
    queryKey: ["profile-live-room", profileId],
    queryFn: () => fetchProfileLiveRoom(profileId),
    enabled: profile.isSuccess && !!profileId && !!user,
    refetchInterval: 12_000,
    staleTime: 0,
  });
  const frame = useFrame(profileId);
  const family = useQuery({ queryKey: keys.myFamily(profileId), queryFn: () => fetchMyFamily(profileId), enabled: profile.isSuccess && !!profileId });
  const photos = useQuery({ queryKey: keys.photos(profileId), queryFn: () => fetchProfilePhotos(profileId), enabled: profile.isSuccess && !!profileId });
  const cover = photos.data?.find((ph) => ph.slot === 0)?.url;
  const gallery = photos.data?.filter((ph) => ph.slot !== 0) ?? [];

  const viewerId = user?.id ?? "";
  const [banDialogOpen, setBanDialogOpen] = useState(false);
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);
  const [banDuration, setBanDuration] = useState("1440");
  const [banReason, setBanReason] = useState("");
  const [banMessage, setBanMessage] = useState("");
  const blockable = canBlock(user?.id ?? null, profileId);
  const blocked = useQuery({ queryKey: ["chat-block-status", viewerId, profileId], queryFn: () => getChatBlockStatus(profileId, viewerId), enabled: blockable });
  const toggleBlock = useMutation({
    mutationFn: (block: boolean) => (block ? blockChatUser(profileId) : unblockChatUser(profileId)),
    onSuccess: async (_, block) => {
      toast(block ? "تمت الإضافة إلى القائمة السوداء" : "تم إلغاء الحظر");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["blocks"] }), queryClient.invalidateQueries({ queryKey: ["chat-block-status", viewerId, profileId] }), queryClient.invalidateQueries({ queryKey: ["moments"] })]);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر تنفيذ الطلب"),
  });

  const cp = useQuery({ queryKey: keys.cp(profileId), queryFn: () => fetchCp(profileId), enabled: profile.isSuccess && !!profileId });
  const myCp = useQuery({ queryKey: keys.cp(viewerId), queryFn: () => fetchCp(viewerId), enabled: !!user && !own });
  const cpPending = useQuery({ queryKey: keys.cpPending(viewerId), queryFn: () => fetchCpPending(viewerId), enabled: !!user && !own });
  const action =
    myCp.isPending || cpPending.isPending
      ? "none"
      : cpAction(user?.id ?? null, profileId, !!myCp.data, !!cp.data, cpPending.data?.find((l) => l.id === profileId)?.direction ?? null);
  const confess = useMutation({
    mutationFn: () => sendCp(viewerId, profileId),
    onSuccess: async () => {
      toast("تم إرسال الاعتراف");
      await queryClient.invalidateQueries({ queryKey: ["cp"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر تنفيذ الطلب"),
  });

  const { isAdmin } = useIsAdmin();
  const bannable = canBan(isAdmin, user?.id ?? null, profileId);
  const banned = useQuery({ queryKey: keys.isBanned(profileId), queryFn: () => fetchIsBanned(profileId), enabled: bannable && profile.isSuccess && !!profileId });
  const toggleBan = useMutation({
    mutationFn: (input: { banned: boolean; reason?: string; durationMinutes?: number | null; message?: string }) =>
      input.banned
        ? banUser(viewerId, profileId, input.reason ?? "", input.durationMinutes ?? null, input.message ?? "")
        : unbanUser(profileId),
    onSuccess: async (_, input) => {
      setBanDialogOpen(false);
      setBanReason("");
      setBanMessage("");
      toast(input.banned ? "تم حظر الحساب وإرسال تفاصيل القرار" : "تم رفع الحظر عن الحساب");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bans"] }),
        queryClient.invalidateQueries({ queryKey: keys.isBanned(profileId) }),
        queryClient.invalidateQueries({ queryKey: ["active-account-ban", profileId] }),
      ]);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر تنفيذ قرار الحظر"),
  });

  const navigate = useNavigate();
  const following = useQuery({ queryKey: keys.userFollowing(profileId), queryFn: () => fetchUserFollowingCount(profileId), enabled: profile.isSuccess && !!profileId });
  const followers = useQuery({ queryKey: ["profile-followers-count", profileId], queryFn: () => fetchUserFollowersCount(profileId), enabled: profile.isSuccess && !!profileId });
  const followable = canFollow(user?.id ?? null, profileId);
  const isFollowing = useQuery({ queryKey: keys.isFollowing(viewerId, profileId), queryFn: () => fetchIsFollowing(viewerId, profileId), enabled: followable });
  const toggleFollow = useMutation({
    mutationFn: (follow: boolean) => (follow ? followUser(viewerId, profileId) : unfollowUser(viewerId, profileId)),
    onSuccess: async (_, follow) => {
      toast(follow ? "تمت المتابعة" : "تم إلغاء المتابعة");
      await queryClient.invalidateQueries({ queryKey: ["user-follows"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر تنفيذ الطلب"),
  });
  const entries = useQuery({ queryKey: keys.entries(profileId), queryFn: async () => { try { return await fetchEntries(profileId); } catch (error) { console.warn("[profile] entrance asset unavailable", error); return []; } }, enabled: profile.isSuccess && !!profileId, retry: 1 });
  const entryItems = entries.data ?? [];
  const [entryPlayback, setEntryPlayback] = useState<(typeof entryItems)[number] | null>(null);
  const playedEntryFor = useRef<string | null>(null);
  useEffect(() => {
    if (!profileId || !entries.isSuccess || playedEntryFor.current === profileId) return;
    playedEntryFor.current = profileId;
    setEntryPlayback(entries.data?.[0] ?? null);
  }, [entries.data, entries.isSuccess, profileId]);
  // Once the name and signature scroll under the top edge, a compact bar with the name and signature takes over.
  const dividerRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const onScroll = () => setCompact(dividerRef.current ? dividerRef.current.getBoundingClientRect().top < 70 : false);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const cpNode = cp.data ? (
                <Link to="/profile/$userId" params={{ userId: cp.data.id }} aria-label={`شريك CP: ${cp.data.name}`} className={`${cpSlot} relative`}>
                  <img src={cp.data.avatar || defaultAvatar.url} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = defaultAvatar.url; }} className="size-full rounded-full object-cover" />
                  <span className="absolute -bottom-1 left-1/2 grid size-5 -translate-x-1/2 place-items-center rounded-full bg-female text-on-media">
                    <Heart className="size-3" fill="currentColor" />
                  </span>
                </Link>
              ) : own ? (
                <Link to="/cp" aria-label="إضافة شريك CP" className={cpSlot}>
                  <span className={cpPlus}>
                    <Plus className="size-6" strokeWidth={3} />
                  </span>
                </Link>
              ) : action === "confess" ? (
                <button type="button" disabled={confess.isPending} onClick={() => confess.mutate()} aria-label="اعتراف CP" className={cpSlot}>
                  <span className={cpPlus}>
                    <Plus className="size-6" strokeWidth={3} />
                  </span>
                </button>
              ) : action === "sent" ? (
                <span role="img" aria-label="تم إرسال اعتراف CP" className={`${cpSlot} opacity-70`}>
                  <span className={cpPlus}>
                    <Check className="size-6" strokeWidth={3} />
                  </span>
                </span>
              ) : action === "incoming" ? (
                <Link to="/cp" aria-label="لديك اعتراف CP من هذا الحساب" className={cpSlot}>
                  <span className={cpPlus}>
                    <Heart className="size-5" fill="currentColor" />
                  </span>
                </Link>
              ) : (
                <span />
              );

  const p = profile.data;
  const barVars = { "--bar": p?.bio ? "4.75rem" : "3rem" } as CSSProperties;

  return (
    <div className="min-h-dvh bg-stage">
      <main style={barVars} className="relative mx-auto min-h-dvh w-full max-w-[480px] overflow-x-clip bg-surface pb-[calc(env(safe-area-inset-bottom)+5.5rem)] font-sans text-ink">
        {entryPlayback ? (
          <div className="fixed inset-0 z-[500] flex h-dvh w-screen items-center justify-center overflow-hidden bg-black/90">
            {entryPlayback.mimeType.toLowerCase().includes("svga") ? (
              <SvgaAssetPlayer key={entryPlayback.id} src={entryPlayback.url} className="absolute inset-0 size-full" loops={1} contentMode="AspectFit" onFinished={() => setEntryPlayback(null)} />
            ) : entryPlayback.mimeType.startsWith("video/") ? (
              <video key={entryPlayback.id} src={entryPlayback.url} autoPlay playsInline loop={false} onEnded={() => setEntryPlayback(null)} onError={() => setEntryPlayback(null)} className="absolute inset-0 size-full object-contain" />
            ) : entryPlayback.mimeType.startsWith("audio/") ? (
              <div className="grid place-items-center gap-2 text-white"><span className="text-4xl">♫</span><audio src={entryPlayback.url} autoPlay onEnded={() => setEntryPlayback(null)} onError={() => setEntryPlayback(null)} /></div>
            ) : (
              <img src={entryPlayback.url || defaultAvatar.url} alt="" className="absolute inset-0 size-full object-contain" />
            )}
            <button type="button" aria-label="تخطي الدخولية وإغلاقها" onClick={() => setEntryPlayback(null)} className="absolute end-4 top-[calc(env(safe-area-inset-top)+12px)] z-10 rounded-full border border-white/30 bg-black/65 px-5 py-2 text-sm font-bold text-white shadow-lg backdrop-blur-sm">تخطي ×</button>
            <span className="absolute bottom-[calc(env(safe-area-inset-bottom)+2rem)] rounded-full bg-white/90 px-4 py-1 text-sm font-bold text-slate-900 shadow">{entryPlayback.name}</span>
          </div>
        ) : null}
        {compact && p ? (
          <div className="fixed inset-x-0 top-0 z-20 mx-auto w-full max-w-[480px] bg-surface pt-[env(safe-area-inset-top)]">
            <div className="grid h-12 grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center gap-2 px-2.5">
              <Link to="/" search={{ tab: "me" }} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center">
                <ChevronRight className="size-7" strokeWidth={2.6} />
              </Link>
              <UserDisplayName name={p.display_name ?? p.name ?? "مستخدم"} vip={0} className="text-[17px] text-ink" />
              {own ? (
                <Link to="/profile/info" aria-label="تعديل الملف الشخصي" className="grid size-9 place-items-center">
                  <SquarePen className="size-6" />
                </Link>
              ) : (
                <span />
              )}
            </div>
            {p.bio ? <p className="h-7 truncate px-4 text-[15px] text-ink-soft">{p.bio}</p> : null}
          </div>
        ) : null}

        <div className="relative aspect-[6/5] overflow-hidden bg-cover">
          <img src={cover ?? bg} alt="" fetchPriority="high" className={`size-full object-cover ${cover ? "" : "object-top opacity-80"}`} />
          <div className="absolute inset-0 bg-linear-to-b from-cover/60 via-transparent via-60% to-surface" />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)] text-on-media drop-shadow-md">
            <Link to="/" search={{ tab: "me" }} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center">
              <ChevronRight className="size-7" strokeWidth={2.6} />
            </Link>
            {own && p ? (
              <Link to="/profile/info" aria-label="تعديل الملف الشخصي" className="grid size-9 place-items-center">
                <SquarePen className="size-6" />
              </Link>
            ) : null}
            {blockable && p && blocked.data !== undefined ? (
              <button
                type="button"
                disabled={toggleBlock.isPending}
                onClick={() => blocked.data?.blockedByMe ? toggleBlock.mutate(false) : setBlockConfirmOpen(true)}
                className="flex h-9 items-center gap-1.5 rounded-full bg-scrim px-3 text-sm"
              >
                <Ban className="size-4" />
                {blocked.data.blockedByMe ? "إلغاء الحظر" : "حظر"}
              </button>
            ) : null}
          </div>
        </div>

        {profile.isPending ? (
          <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>
        ) : profile.isError ? (
          <p role="alert" className="py-10 text-center text-sm text-destructive">
            تعذّر تحميل الملف الشخصي، أعد المحاولة لاحقًا.
          </p>
        ) : !p ? (
          <div className="px-3 py-8">
            <EmptyPanel text="هذا الحساب غير موجود" />
          </div>
        ) : (
          <>
            <div className="relative -mt-[4.75rem] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end px-2.5">
              <span aria-hidden="true" />
              <span className="relative block size-[5.5rem] shrink-0">
                <img src={p.avatar_url || p.avatar || defaultAvatar.url} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = defaultAvatar.url; }} className="size-full rounded-full object-cover shadow-md" />
                <AvatarFrame asset={frame} />
              </span>
              {cpNode}
              {liveRoom.data?.room_id ? (
                <Link to="/room/$roomId" params={{ roomId: liveRoom.data.room_id }} aria-label="دخول الغرفة التي يوجد بها المستخدم" title={`دخول غرفة ${liveRoom.data.room_name ?? "المستخدم"}`} className="absolute right-2 top-1/2 z-20 -translate-y-1/2">
                  <RoomBadge room={liveRoom.data.room_name ?? "غرفة"} />
                </Link>
              ) : null}
            </div>

            <div className="flex flex-col items-center px-4 text-center">
              <div className="mt-5 flex items-center justify-center gap-2">
                <UserDisplayName name={p.display_name ?? p.name ?? "مستخدم"} vip={0} className="text-xl text-ink" />
                {p.country && PROFILE_COUNTRY_FLAGS[p.country] ? (
                  <span className="flex items-center gap-1.5 text-xs text-ink-soft">
                    <Flag country={PROFILE_COUNTRY_FLAGS[p.country]} />
                    {p.country}
                  </span>
                ) : null}
              </div>
              <div className="mt-2.5 flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(String(p.uid));
                    toast("تم نسخ المعرّف");
                  }}
                  aria-label="نسخ المعرّف"
                  className="flex items-center gap-1.5 text-[13px] text-ink-soft"
                  dir="ltr"
                >
                  <Copy className="size-3.5" />
                  UID:{p.uid}
                </button>
                <UserBadges className="justify-center" userId={profileId} level={wealthLevel(Number(p.gift_value ?? 0))} />
              </div>

              <dl className="mt-5 flex items-center justify-center gap-6 text-sm">
                {[
                  { label: "متابعة", value: following.data ?? 0 },
                  { label: "المعجبين", value: followers.data ?? 0 },
                  { label: "الكاريزما", value: Number(p.gift_received_points ?? 0) },
                ].map((s) => (
                  <div key={s.label} className="flex items-baseline gap-1.5">
                    <dd className="text-base font-bold">{s.value}</dd>
                    <dt className="text-ink-soft">{s.label}</dt>
                  </div>
                ))}
              </dl>

              {p.bio ? (
                <p className="mt-3 w-full whitespace-pre-wrap break-words text-start text-[15px] leading-6 text-ink-soft">{p.bio}</p>
              ) : own ? (
                <p className="mt-3 w-full text-start text-sm text-ink-soft/80">أضف توقيعك من زر التعديل بالأعلى.</p>
              ) : null}

              {bannable && banned.data !== undefined ? (
                <button
                  type="button"
                  disabled={toggleBan.isPending}
                  onClick={() => banned.data ? toggleBan.mutate({ banned: false }) : setBanDialogOpen(true)}
                  className="mt-3 flex h-9 items-center gap-1.5 rounded-full border border-destructive px-4 text-sm text-destructive disabled:opacity-50"
                >
                  <ShieldBan className="size-4" />
                  {banned.data ? "رفع الحظر عن الحساب" : "حظر الحساب من التطبيق"}
                </button>
              ) : null}
            </div>

            <div ref={dividerRef} className="mt-4 h-2 bg-chip/70" />

            <nav
              className="no-scrollbar sticky top-[calc(env(safe-area-inset-top)+var(--bar))] z-10 flex gap-5 overflow-x-auto bg-surface px-4 pt-3"
              aria-label="أقسام الملف"
            >
              {views.map((v) => {
                const active = v.view === view;
                return (
                  <Link
                    key={v.label}
                    to="/profile/$userId"
                    params={{ userId: profileId }}
                    search={v.view ? { view: v.view } : {}}
                    replace
                    aria-current={active ? "page" : undefined}
                    className={`relative shrink-0 pb-2 text-[17px] ${active ? "font-bold text-ink" : "text-ink-soft"}`}
                  >
                    {v.label}
                    {active ? <span className="absolute inset-x-2 bottom-0 h-1 rounded-full bg-teal" aria-hidden="true" /> : null}
                  </Link>
                );
              })}
            </nav>

            <div className="min-h-[calc(100dvh-7.5rem)] space-y-3 px-3 pt-3">
              {view === "moments" ? (
                <MomentFeed authorId={profileId} emptyText="لا توجد لحظات منشورة بعد" />
              ) : view === "medals" ? (
                <EmptyPanel text="لا توجد ميداليات بعد" />
              ) : view === "relations" ? (
                <>
                  <h2 className="text-[13px] text-ink-soft" dir="ltr" style={{ textAlign: "right" }}>
                    CP
                  </h2>
                  <div className="plate-cp grid h-28 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center rounded-2xl px-5">
                    <div className="flex w-16 min-w-0 flex-col items-center gap-1 justify-self-start">
                      <img src={p.avatar_url || p.avatar || defaultAvatar.url} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = defaultAvatar.url; }} loading="lazy" className="size-14 rounded-full object-cover ring-2 ring-female" />
                      <UserDisplayName name={p.display_name ?? p.name ?? "مستخدم"} className="w-full text-xs" />
                    </div>
                    <span className="frame-gold grid size-16 place-items-center rounded-full shadow-md" aria-hidden="true">
                      <Heart className="size-9 text-female" fill="currentColor" />
                    </span>
                    {cpNode}
                  </div>
                  {[
                    { label: "صديق حميم", plate: "plate-friend", ink: "text-on-media" },
                    { label: "صديقة حميمة", plate: "plate-friend-soft", ink: "text-gold-brown" },
                  ].map((f) => (
                    <section key={f.label} aria-label={f.label}>
                      <h2 className="pb-2 pt-3 text-[13px] text-ink-soft">{f.label}</h2>
                      <div className={`${f.plate} flex h-40 w-28 flex-col items-center justify-center gap-3 rounded-lg ${f.ink}`}>
                        <span className="grid size-12 place-items-center rounded-full bg-on-media/20 ring-1 ring-on-media/40">
                          <Plus className="size-6" strokeWidth={3} />
                        </span>
                        <p className="text-sm">في الانتظار</p>
                      </div>
                    </section>
                  ))}
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link to="/wealth" className="grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-wealth px-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs text-on-media">مستوى الثروة</p>
                        <p className="text-lg font-bold leading-6 text-on-media" dir="ltr" style={{ textAlign: "right" }}>
                          Lv.{wealthLevel(Number(p.gift_value ?? 0))}
                        </p>
                      </div>
                      <span className="plate-silver grid size-10 place-items-center rounded-full text-ink-soft">
                        <Gem className="size-5" />
                      </span>
                    </Link>

                  </div>
                  {gallery.length > 0 ? (
                    <>
                      <h2 className="pt-1 text-base">الصور</h2>
                      <ul className="grid grid-cols-3 gap-1.5">
                        {gallery.map((ph) => (
                          <li key={ph.slot}>
                            <img src={ph.url} alt={`صورة من ملف ${p.display_name ?? p.name ?? "مستخدم"}`} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                  <h2 className="pt-2 text-base">العائلة</h2>
                  {family.data ? (
                    <Link to="/family/$familyId" params={{ familyId: family.data.id }} className="grid h-[4.5rem] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-2xl border border-amber-300/70 bg-[linear-gradient(110deg,#174e66_0%,#246b68_34%,#744b85_68%,#a76b32_100%)] px-3 shadow-lg shadow-purple-950/20">
                      <FamilyLogo url={family.data.logo_url} name={family.data.name} className="size-12 rounded-md text-2xl ring-2 ring-amber-200 shadow-md" />
                      <div className="min-w-0 text-center">
                        <p className="truncate text-[15px] font-bold text-white drop-shadow">{family.data.name}</p>
                        {family.data.badge?.trim() ? (
                          <span className="mt-1 inline-flex max-w-full items-center justify-center truncate rounded-full border border-amber-200 bg-[linear-gradient(110deg,#fff1b8_0%,#e7b95b_48%,#fff0b1_100%)] px-2.5 py-0.5 text-[11px] font-extrabold text-[#56370b] shadow-sm">
                            {family.data.badge.trim()}
                          </span>
                        ) : null}
                      </div>
                      <img src={crest} alt="" loading="lazy" className="size-12 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,.45)]" />
                    </Link>
                  ) : (
                    <div className="grid h-[4.5rem] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-2xl border border-sky-300/60 bg-[linear-gradient(110deg,#164e63_0%,#315b86_45%,#664b86_100%)] px-3 shadow-lg">
                      <img src={crest} alt="" loading="lazy" className="size-12 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,.45)]" />
                      <p className="truncate text-center text-[15px] font-bold text-white">لم ينضم إلى العائلة بعد</p>
                      <img src={crest} alt="" loading="lazy" className="size-12 object-contain grayscale" />
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-2">
                    <h2 className="text-base">الدخولة</h2>
                    <Link to={own ? "/bag" : "/store"} search={{ cat: "entry" }} className="flex items-center gap-0.5 text-[13px] text-ink-soft">
                      تفاصيل
                      <ChevronLeft className="size-4" />
                    </Link>
                  </div>
                  {entryItems.length === 0 ? <EmptyPanel text="لا توجد دخولة حاليا" /> : null}
                  <div className="flex items-center justify-between pt-2">
                    <h2 className="text-base">جدار الهدايا</h2>
                    <button type="button" onClick={() => toast("لا توجد هدايا بعد")} className="flex items-center gap-0.5 text-[13px] text-ink-soft">
                      تفاصيل
                      <ChevronLeft className="size-4" />
                    </button>
                  </div>
                  <EmptyPanel text="الهدية لم تضاء بعد" />
                </>
              )}
            </div>
            {!own ? (
              <div className="fixed inset-x-0 bottom-0 z-20 mx-auto grid w-full max-w-[480px] grid-cols-2 gap-3 bg-linear-to-t from-surface from-60% to-transparent px-3.5 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-4">
                <button
                  type="button"
                  disabled={toggleFollow.isPending || (followable && isFollowing.isPending)}
                  onClick={() => (followable ? toggleFollow.mutate(!isFollowing.data) : void navigate({ to: "/auth" }))}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-linear-to-b from-gold to-sun text-[15px] font-bold text-on-media shadow-md disabled:opacity-60"
                >
                  {isFollowing.data ? <Check className="size-5" strokeWidth={3} /> : <Plus className="size-5" strokeWidth={3} />}
                  {isFollowing.data ? "تمت المتابعة" : "متابعة"}
                </button>
                {blocked.isPending ? (
                  <div className="flex h-11 items-center justify-center rounded-full bg-muted text-sm text-muted-foreground">جارٍ التحقق من الحظر…</div>
                ) : blocked.data?.blockedByThem ? (
                  <div className="flex h-11 items-center justify-center rounded-full bg-muted px-2 text-center text-xs font-semibold text-muted-foreground">لا يمكنك مراسلة هذا المستخدم لأنه قام بحظرك</div>
                ) : blocked.data?.blockedByMe ? (
                  <button type="button" onClick={() => toggleBlock.mutate(false)} disabled={toggleBlock.isPending} className="flex h-11 items-center justify-center rounded-full bg-muted text-sm font-bold text-foreground">إلغاء الحظر لإرسال رسالة</button>
                ) : (
                  <Link to="/messages/$userId" params={{ userId: profileId }} className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-linear-to-b from-leaf to-teal text-[15px] font-bold text-on-media shadow-md">
                    <MessageCircle className="size-5" fill="currentColor" />
                    رسالة خاصة
                  </Link>
                )}
              </div>
            ) : null}
          </>
        )}
      </main>
      <AlertDialog open={blockConfirmOpen} onOpenChange={setBlockConfirmOpen}>
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-[380px] rounded-[28px] border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl" dir="rtl">
          <AlertDialogHeader className="text-right">
            <div className="mb-2 grid size-12 place-items-center rounded-2xl bg-rose-50 text-rose-600"><Ban className="size-6" /></div>
            <AlertDialogTitle className="text-lg font-black text-slate-900">تأكيد حظر المستخدم</AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-slate-600">هل توافق على حظر هذا المستخدم؟ لن يتمكن أي منكما من مراسلة الآخر حتى إلغاء الحظر.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-5 flex-row gap-2 sm:space-x-0">
            <AlertDialogCancel className="mt-0 h-11 flex-1 rounded-full border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200">إلغاء</AlertDialogCancel>
            <AlertDialogAction className="h-11 flex-1 rounded-full bg-rose-600 text-white hover:bg-rose-700" onClick={() => toggleBlock.mutate(true)}>تأكيد الحظر</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {banDialogOpen ? (
        <div className="fixed inset-0 z-[900] flex items-end justify-center bg-black/60 p-3 sm:items-center">
          <section role="dialog" aria-modal="true" aria-labelledby="ban-dialog-title" className="w-full max-w-[440px] rounded-[28px] border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl">
            <h2 id="ban-dialog-title" className="text-lg font-black text-slate-900">حظر الحساب من التطبيق</h2>
            <p className="mt-1 text-sm text-slate-600">سيصل للمستخدم إشعار يوضح سبب الحظر ومدته ورسالة الإدارة.</p>
            <label className="mt-4 block text-sm font-bold text-slate-800">مدة الحظر</label>
            <select value={banDuration} onChange={event => setBanDuration(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900">
              <option value="60">ساعة واحدة</option>
              <option value="1440">24 ساعة</option>
              <option value="10080">7 أيام</option>
              <option value="43200">30 يومًا</option>
              <option value="permanent">دائم</option>
            </select>
            <label className="mt-3 block text-sm font-bold text-slate-800">سبب الحظر (إلزامي)</label>
            <textarea value={banReason} onChange={event => setBanReason(event.target.value)} maxLength={300} rows={3} placeholder="اكتب سبب إيقاف الحساب" className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900" />
            <label className="mt-3 block text-sm font-bold text-ink">رسالة للمستخدم</label>
            <textarea value={banMessage} onChange={event => setBanMessage(event.target.value)} maxLength={600} rows={2} placeholder="رسالة توضيحية (اختياري)" className="mt-1 w-full rounded-xl border border-chip-border bg-surface p-3 text-sm text-ink" />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setBanDialogOpen(false)} className="h-11 rounded-full bg-slate-100 text-sm font-bold text-slate-700">إلغاء</button>
              <button type="button" disabled={!banReason.trim() || toggleBan.isPending} onClick={() => toggleBan.mutate({ banned: true, reason: banReason.trim(), durationMinutes: banDuration === "permanent" ? null : Number(banDuration), message: banMessage.trim() })} className="h-11 rounded-full bg-rose-600 text-sm font-bold text-white disabled:opacity-50">
                {toggleBan.isPending ? "جارٍ التنفيذ…" : "تأكيد الحظر"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
