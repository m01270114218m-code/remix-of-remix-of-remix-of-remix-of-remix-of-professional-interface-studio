import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, ChevronLeft, ChevronRight, Copy, Check, Gem, Heart, MessageCircle, Plus, ShieldBan, SquarePen } from "lucide-react";
import { toast } from "sonner";
import { useGoBack } from "@/hooks/use-back";

import bg from "@/assets/bg.webp";
import crest from "@/assets/gift-crest.webp";
import mask from "@/assets/mask.webp";
import { AvatarFrame, EmptyPanel, FamilyLogo, UserBadges, UserDisplayName } from "@/components/rooms/bits";
import type { ProfileCatalogAsset } from "@/lib/rooms-data";
import { MomentFeed } from "@/components/rooms/moment-feed";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { useIsAdmin } from "@/hooks/use-admin";
import { useNavigate } from "@tanstack/react-router";
import { useAuthUser } from "@/hooks/use-auth";
import { useFrame, useVipLevel } from "@/hooks/use-wallet";
import { vipEmblem } from "@/lib/vip-catalog";
import { banUser, cpAction, fetchCp, fetchCpPending, sendCp, blockUser, canBan, canBlock, canFollow, fetchEntries, fetchIsFollowing, fetchUserFollowingCount, followUser, unfollowUser, fetchIsBanned, fetchMyFamily, fetchProfile, fetchProfilePhotos, fetchRecentRooms, fetchFollowingRooms, fetchUserFollowersCount, isBlocked, keys, unbanUser, unblockUser } from "@/lib/rooms-data";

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
  const own = !!user?.id && user.id === profileId;
  const vipLevel = useVipLevel(profileId);
  const frame = useFrame(profileId);
  const family = useQuery({ queryKey: keys.myFamily(profileId), queryFn: () => fetchMyFamily(profileId), enabled: profile.isSuccess && !!profileId });
  const recentRooms = useQuery({ queryKey: ["profile-recent-rooms", profileId], queryFn: () => fetchRecentRooms(profileId), enabled: profile.isSuccess && !!profileId, staleTime: 30_000 });
  const followedRooms = useQuery({ queryKey: ["profile-followed-rooms", profileId], queryFn: () => fetchFollowingRooms(profileId), enabled: profile.isSuccess && !!profileId, staleTime: 30_000 });

  const photos = useQuery({ queryKey: keys.photos(profileId), queryFn: () => fetchProfilePhotos(profileId), enabled: profile.isSuccess && !!profileId });
  const cover = photos.data?.find((ph) => ph.slot === 0)?.url;
  const gallery = photos.data?.filter((ph) => ph.slot !== 0) ?? [];

  const viewerId = user?.id ?? "";
  const blockable = canBlock(user?.id ?? null, profileId);
  const blocked = useQuery({ queryKey: keys.isBlocked(viewerId, profileId), queryFn: () => isBlocked(viewerId, profileId), enabled: blockable });
  const toggleBlock = useMutation({
    mutationFn: (block: boolean) => (block ? blockUser(viewerId, profileId) : unblockUser(viewerId, profileId)),
    onSuccess: async (_, block) => {
      toast(block ? "تمت الإضافة إلى القائمة السوداء" : "تم إلغاء الحظر");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["blocks"] }), queryClient.invalidateQueries({ queryKey: ["moments"] })]);
    },
    onError: () => toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى"),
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
    onError: () => toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى"),
  });

  const { isAdmin } = useIsAdmin();
  const bannable = canBan(isAdmin, user?.id ?? null, profileId);
  const banned = useQuery({ queryKey: keys.isBanned(profileId), queryFn: () => fetchIsBanned(profileId), enabled: bannable && profile.isSuccess && !!profileId });
  const toggleBan = useMutation({
    mutationFn: (ban: boolean) => (ban ? banUser(viewerId, profileId) : unbanUser(profileId)),
    onSuccess: async (_, ban) => {
      toast(ban ? "تم حظر الحساب من التطبيق" : "تم رفع الحظر عن الحساب");
      await queryClient.invalidateQueries({ queryKey: ["bans"] });
    },
    onError: () => toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى"),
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
    onError: () => toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى"),
  });
  const entries = useQuery({ queryKey: keys.entries(profileId), queryFn: async () => { try { return await fetchEntries(profileId); } catch (error) { console.warn("[profile] entrance asset unavailable", error); return []; } }, enabled: profile.isSuccess && !!profileId, retry: 1 });
  const [entryEffect, setEntryEffect] = useState<ProfileCatalogAsset | null>(null);
  const entryProfileId = useRef<string | null>(null);
  useEffect(() => {
    if (!profile.isSuccess || !entries.isSuccess || entryProfileId.current === profileId) return;
    entryProfileId.current = profileId;
    setEntryEffect(entries.data?.[0] ?? null);
  }, [entries.data, entries.isSuccess, profile.isSuccess, profileId]);
  useEffect(() => {
    if (!entryEffect) return;
    const mime = String(entryEffect.mimeType ?? "").toLowerCase();
    // Let animated entrance media finish naturally; the previous short timeout cut longer SVGA/video entries.
    const timeout = window.setTimeout(() => setEntryEffect(null), mime.includes("svga") || mime.startsWith("video/") || mime.startsWith("audio/") ? 120000 : 4500);
    return () => window.clearTimeout(timeout);
  }, [entryEffect]);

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
                  <img src={cp.data.avatar ?? mask} alt="" referrerPolicy="no-referrer" className="size-full rounded-full object-cover" />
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
  const emblem = vipEmblem(vipLevel) ?? vipEmblem(1);
  const barVars = { "--bar": p?.bio ? "4.75rem" : "3rem" } as CSSProperties;

  return (
    <div className="min-h-dvh bg-stage">
      <main style={barVars} className="relative mx-auto min-h-dvh w-full max-w-[480px] overflow-x-clip bg-surface pb-[calc(env(safe-area-inset-bottom)+5.5rem)] font-sans text-ink">
        {entryEffect ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/40">
            {String(entryEffect.mimeType ?? "").toLowerCase().includes("svga") ? (
              <SvgaAssetPlayer key={entryEffect.id} src={entryEffect.url} className="absolute inset-0 size-full" loops={1} contentMode="AspectFit" onFinished={() => setEntryEffect(null)} />
            ) : String(entryEffect.mimeType ?? "").toLowerCase().startsWith("video/") ? (
              <video src={entryEffect.url} autoPlay playsInline loop={false} onEnded={() => setEntryEffect(null)} onError={() => setEntryEffect(null)} className="absolute inset-0 size-full object-cover" />
            ) : String(entryEffect.mimeType ?? "").toLowerCase().startsWith("audio/") ? (
              <div className="grid place-items-center gap-2 text-white"><span className="text-4xl">♫</span><audio src={entryEffect.url} autoPlay onEnded={() => setEntryEffect(null)} onError={() => setEntryEffect(null)} /></div>
            ) : (
              <img src={entryEffect.url} alt="" className="absolute inset-0 size-full object-contain" />
            )}
            <button type="button" aria-label="تخطي الدخولية وإغلاقها" onClick={() => setEntryEffect(null)} className="absolute end-4 z-[60] rounded-full border border-white/30 bg-black/65 px-5 py-2 text-sm font-bold text-white shadow-lg backdrop-blur-sm" style={{ top: "calc(env(safe-area-inset-top, 0px) + 12px)" }}>تخطي ×</button>
            <span className="absolute bottom-[calc(env(safe-area-inset-bottom)+1.5rem)] rounded-full bg-white/90 px-4 py-1 text-sm font-bold text-slate-900 shadow">{profile.data?.display_name ?? profile.data?.name ?? "مستخدم"}</span>
          </div>
        ) : null}
        {compact && p ? (
          <div className="fixed inset-x-0 top-0 z-20 mx-auto w-full max-w-[480px] bg-surface pt-[env(safe-area-inset-top)]">
            <div className="grid h-12 grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center gap-2 px-2.5">
              <Link to="/" search={{ tab: "me" }} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center">
                <ChevronRight className="size-7" strokeWidth={2.6} />
              </Link>
              <UserDisplayName name={p.display_name ?? p.name ?? "مستخدم"} vip={vipLevel} className="text-[17px] text-ink" />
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
                onClick={() => toggleBlock.mutate(!blocked.data)}
                className="flex h-9 items-center gap-1.5 rounded-full bg-scrim px-3 text-sm"
              >
                <Ban className="size-4" />
                {blocked.data ? "إلغاء الحظر" : "حظر"}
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
              {own ? (
                <Link to="/vip" search={{}} className="flex w-16 flex-col items-center justify-self-start">
                  <img src={emblem ?? ""} alt="" className={`size-16 object-contain ${vipLevel > 0 ? "" : "grayscale"}`} />
                  <span className="frame-gold -mt-2.5 rounded-sm px-1.5 text-[10px] font-bold leading-4 text-gold-brown">فتح المقعد</span>
                </Link>
              ) : vipLevel > 0 ? (
                <img src={emblem ?? ""} alt={`VIP ${vipLevel}`} className="size-16 justify-self-start object-contain" />
              ) : (
                <span />
              )}
              <span className="relative block size-[5.5rem] shrink-0">
                <img src={p.avatar_url ?? p.avatar ?? mask} alt="" referrerPolicy="no-referrer" className="size-full rounded-full object-cover shadow-md" />
                <AvatarFrame asset={frame} />
                <span className="absolute bottom-1 left-1 size-3.5 rounded-full bg-online ring-2 ring-surface" aria-hidden="true" />
              </span>
              {cpNode}
            </div>

            <div className="flex flex-col items-center px-4 text-center">
              <UserDisplayName name={p.display_name ?? p.name ?? "مستخدم"} vip={vipLevel} className="mt-5 text-xl text-ink" />
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3">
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
                
              </div>

              <dl className="mt-5 flex items-center justify-center gap-6 text-sm">
                {[
                  { label: "متابعة", value: following.data ?? 0 },
                  { label: "المعجبين", value: followers.data ?? 0 },
                  { label: "الكاريزما", value: Number(p.gift_value ?? 0) },
                ].map((s) => (
                  <div key={s.label} className="flex items-baseline gap-1.5">
                    <dd className="text-base font-bold">{s.value}</dd>
                    <dt className="text-ink-soft">{s.label}</dt>
                  </div>
                ))}
              </dl>

              <UserBadges className="mt-4 w-full" vip={vipLevel} />

              {p.bio ? (
                <p className="mt-3 w-full whitespace-pre-wrap break-words text-start text-[15px] leading-6 text-ink-soft">{p.bio}</p>
              ) : own ? (
                <p className="mt-3 w-full text-start text-sm text-ink-soft/80">أضف توقيعك من زر التعديل بالأعلى.</p>
              ) : null}

              {bannable && banned.data !== undefined ? (
                <button
                  type="button"
                  disabled={toggleBan.isPending}
                  onClick={() => toggleBan.mutate(!banned.data)}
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
                      <img src={p.avatar_url ?? p.avatar ?? mask} alt="" referrerPolicy="no-referrer" loading="lazy" className="size-14 rounded-full object-cover ring-2 ring-female" />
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
                        <p className="truncate text-xs text-on-media">مستوى الحساب</p>
                        <p className="text-lg font-bold leading-6 text-on-media" dir="ltr" style={{ textAlign: "right" }}>
                          Lv.{Number(p.level ?? 0)}
                        </p>
                      </div>
                      <span className="plate-silver grid size-10 place-items-center rounded-full text-ink-soft">
                        <Gem className="size-5" />
                      </span>
                    </Link>
                    <div className={`${vipLevel > 0 ? "plate-vip" : "plate-silver"} grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-3`}>
                      <div className="min-w-0">
                        <p className={`truncate text-xs ${vipLevel > 0 ? "text-on-media" : "text-ink-soft"}`}>مستوى VIP</p>
                        <p className={`text-lg font-bold leading-6 ${vipLevel > 0 ? "text-on-media" : "text-ink"}`} dir="ltr" style={{ textAlign: "right" }}>
                          {vipLevel > 0 ? `Lv.${vipLevel}` : "-"}
                        </p>
                      </div>
                      <img src={emblem ?? ""} alt="" loading="lazy" className={`size-12 object-contain ${vipLevel > 0 ? "" : "grayscale"}`} />
                    </div>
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
                  <h2 className="pt-2 text-base">الغرف الأخيرة</h2>
                  {recentRooms.isPending ? (
                    <p className="py-3 text-center text-xs text-ink-soft">جارٍ تحميل الغرف…</p>
                  ) : recentRooms.data?.length ? (
                    <ul className="grid grid-cols-2 gap-2">
                      {recentRooms.data.map((room) => (
                        <li key={room.id}>
                          <Link to="/room/$roomId" params={{ roomId: room.id }} className="flex min-w-0 items-center gap-2 rounded-xl bg-chip/70 p-2">
                            <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-surface">
                              {room.cover ? <img src={room.cover} alt="" loading="lazy" className="size-full object-cover" /> : <span className="grid size-full place-items-center text-lg">🎙️</span>}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{room.name}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyPanel text="لا توجد غرف زارها هذا الحساب بعد" />
                  )}
                  <h2 className="pt-2 text-base">الغرف المتابَعة</h2>
                  {followedRooms.isPending ? (
                    <p className="py-3 text-center text-xs text-ink-soft">جارٍ تحميل الغرف المتابَعة…</p>
                  ) : followedRooms.data?.length ? (
                    <ul className="grid grid-cols-2 gap-2">
                      {followedRooms.data.map((room) => (
                        <li key={room.id}>
                          <Link to="/room/$roomId" params={{ roomId: room.id }} className="flex min-w-0 items-center gap-2 rounded-xl bg-chip/70 p-2">
                            <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-surface">
                              {room.cover ? <img src={room.cover} alt="" loading="lazy" className="size-full object-cover" /> : <span className="grid size-full place-items-center text-lg">🎙️</span>}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold">{room.name}</span>
                              <span className="block truncate text-[10px] text-ink-soft">{room.ownerName}</span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyPanel text="لا توجد غرف يتابعها هذا الحساب بعد" />
                  )}
                  <h2 className="pt-2 text-base">العائلة</h2>
                  {family.data ? (
                    <Link to="/family/$familyId" params={{ familyId: family.data.id }} className="plate-steel grid h-[4.5rem] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-4">
                      <FamilyLogo url={family.data.logo_url} name={family.data.name} className="size-12 rounded-md text-2xl ring-2 ring-on-media/70" />
                      <p className="truncate text-center text-[15px] font-bold text-on-media">{family.data.name}</p>
                      <img src={crest} alt="" loading="lazy" className="size-12 object-contain grayscale" />
                    </Link>
                  ) : (
                    <div className="plate-steel grid h-[4.5rem] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-4">
                      <img src={crest} alt="" loading="lazy" className="size-12 object-contain grayscale" />
                      <p className="truncate text-center text-[15px] font-bold text-on-media">لم ينضم إلى العائلة بعد</p>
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
                  {entryItems.length > 0 ? (
                    <ul className="grid grid-cols-4 gap-2">
                      {entryItems.slice(0, 4).map((item) => (
                        <li key={item.id} className="min-w-0 text-center">
                          <span className="frame-gold block aspect-square rounded-md p-1 shadow-sm">
                            {item.mimeType.includes("svga") ? <SvgaAssetPlayer src={item.url} className="size-full" loops={1} /> : item.mimeType.startsWith("video/") ? <video src={item.url} autoPlay loop muted playsInline className="size-full object-contain" /> : item.mimeType.startsWith("audio/") ? <audio src={item.url} controls className="w-full" /> : <img src={item.url} alt="" loading="lazy" className="size-full rounded-sm bg-gold-brown object-cover" />}
                          </span>
                          <p className="mt-1 truncate text-xs text-ink-soft">{item.name}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyPanel text="لا توجد دخولة حاليا" />
                  )}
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
                <Link
                  to="/messages/$userId"
                  params={{ userId: profileId }}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-linear-to-b from-leaf to-teal text-[15px] font-bold text-on-media shadow-md"
                >
                  <MessageCircle className="size-5" fill="currentColor" />
                  رسالة خاصة
                </Link>
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
