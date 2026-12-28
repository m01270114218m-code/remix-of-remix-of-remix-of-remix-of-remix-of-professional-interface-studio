import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, ListFilter, Lock, Pause, Play } from "lucide-react";

import roomFrame1 from "@/assets/room-frame1.webp";
import roomFrame2 from "@/assets/room-frame2.webp";
import roomFrame3 from "@/assets/room-frame3.webp";
import catGold from "@/assets/cat-gold.webp";
import catBlue from "@/assets/cat-blue.webp";
import catTeal from "@/assets/cat-teal.webp";
import mask from "@/assets/mask.webp";
import woman from "@/assets/woman.webp";
import man from "@/assets/man.webp";
import couple from "@/assets/couple.webp";
import quran1 from "@/assets/quran1.webp";
import quran2 from "@/assets/quran2.webp";
import { useAuthUser } from "@/hooks/use-auth";
import { usePersistentRoom } from "@/components/room/persistent-room";
import { supabase } from "@/integrations/supabase/client";
import { fetchFollowing, fetchRooms, fetchRankBoard, followRoom, keys, unfollowRoom } from "@/lib/rooms-data";
import { Equalizer, Flag, LetterTile, ProfileAvatar, UserDisplayName, countryFlagCode, type Country } from "./bits";

const countries = ["الجزائر", "الإمارات", "الأردن", "البحرين", "السعودية", "السودان", "الصومال", "العراق", "الكويت", "المغرب", "اليمن", "تركيا", "تونس", "جزر القمر", "جيبوتي", "سوريا", "عُمان", "فلسطين", "قطر", "لبنان", "ليبيا", "مصر", "موريتانيا"];

const countryFlagFor = (value?: string | null): Country | null => countryFlagCode(value);
const countryMatches = (value: string | null | undefined, country: string) =>
  !!countryFlagCode(value) && countryFlagCode(value) === countryFlagCode(country);

const categories = [
  { key: "charisma" as const, title: "الكاريزما", art: catBlue, search: {} },
  { key: "gifts" as const, title: "ارسال الهدايا", art: catGold, search: { type: "gifts" } },
  { key: "luck" as const, title: "الحظ", art: catTeal, search: { type: "luck" } },
] as const;

// ornate frames for the first three rooms: art, aspect, cover inset [left, top, right, bottom] in %
const rankFrames = [
  { art: roomFrame1, aspect: "1012 / 975", inset: [5, 6, 6.5, 8] },
  { art: roomFrame2, aspect: "1003 / 981", inset: [7.5, 8.5, 8, 8.5] },
  { art: roomFrame3, aspect: "1004 / 992", inset: [10.5, 13, 11, 12] },
] as const;

type Card = {
  key: string;
  title: string;
  owner: string;
  avatar: string;
  cover: string | null;
  level?: number;
  count?: number;
  publicId?: number;
  roomId?: string;
  ownerId?: string;
  privateRoom?: boolean;
  country?: string | null;
  countryFlag?: Country | null;
};

const sampleRooms: Card[] = [
  { key: "s1", title: "الكلم الطيب", owner: "الكلم الطيب", cover: quran1, level: 1, count: 48, avatar: mask },
  { key: "s2", title: "الـرايـ🥃ـق", owner: "وكاله الـرايـ🥃ـق", cover: couple, level: 2, count: 66, avatar: man },
  { key: "s3", title: "وكاإبيه مبـاركة", owner: "وكاإبيه مبـاركة", cover: null, level: 3, count: 33, avatar: woman },
  { key: "s4", title: "مجالس الصالحين", owner: "مجالس الصالحين", cover: quran2, level: 1, count: 21, avatar: mask },
  { key: "s5", title: "سهرة الأصدقاء", owner: "وكالة النجوم", cover: couple, level: 4, count: 17, avatar: woman },
  { key: "s6", title: "ليالي الطرب", owner: "وكالة الطرب", cover: quran1, level: 2, count: 12, avatar: man },
];

function RoomCard({
  card,
  rank,
  follow,
  onOpen,
}: {
  card: Card;
  rank: number | null;
  follow: { followed: boolean; busy: boolean; onToggle: () => void } | null;
  onOpen?: () => void;
}) {
  const frame = rank !== null ? rankFrames[rank] : undefined;
  const inset = frame?.inset ?? [0, 0, 0, 0];
  return (
    <article className="min-w-0">
      <div
        role={onOpen ? "button" : undefined}
        tabIndex={onOpen ? 0 : undefined}
        onClick={onOpen}
        onKeyDown={(event) => { if (onOpen && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); onOpen(); } }}
        className={`relative ${frame ? "" : "frame-plain overflow-hidden rounded-2xl p-[2px] shadow-[var(--shadow-card)]"} ${onOpen ? "cursor-pointer" : ""}`}
        style={{ aspectRatio: frame?.aspect ?? "1 / 1" }}
      >
        <div
          className={`absolute overflow-hidden bg-surface ${frame ? "rounded-md" : "inset-[2px] rounded-[14px]"}`}
          style={frame ? { left: `${inset[0]}%`, top: `${inset[1]}%`, right: `${inset[2]}%`, bottom: `${inset[3]}%` } : undefined}
        >
          {card.cover ? (
            <img src={card.cover} alt="" loading={rank !== null ? "eager" : "lazy"} fetchPriority={rank !== null ? "high" : "auto"} decoding="async" className="size-full object-cover" />
          ) : (
            <LetterTile letter={card.title.charAt(0)} className="size-full text-6xl" />
          )}
          <span className="absolute inset-x-0 top-0 h-2/5 bg-linear-to-b from-scrim to-transparent" />
          <span className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-scrim to-transparent" />
          <div className="absolute right-2 bottom-6 z-[6] flex max-w-[82%] items-center gap-1.5" dir="rtl">
            {card.ownerId ? (
              <ProfileAvatar
                userId={card.ownerId}
                src={card.avatar}
                className="size-7 rounded-full border border-white/90 bg-black/30 p-[1px] shadow-[0_1px_5px_rgba(0,0,0,.75)]"
                imageClassName="border border-white/70"
              />
            ) : (
              <span className="size-7 shrink-0 overflow-hidden rounded-full border border-white/90 bg-black/30 p-[1px] shadow-[0_1px_5px_rgba(0,0,0,.75)]">
                <img src={card.avatar} alt="" className="size-full rounded-full object-cover" />
              </span>
            )}
            <span className="min-w-0 truncate text-sm font-bold text-white drop-shadow-[0_2px_3px_rgba(0,0,0,.95)]" dir="auto">
              {card.owner}
            </span>
          </div>
          {card.privateRoom ? <Lock className="absolute left-2 top-2 z-10 size-4 text-gold drop-shadow" aria-label="غرفة مقفولة بكلمة مرور" /> : null}
          {card.level !== undefined ? (
            <span className="absolute right-2 top-8 rounded-full bg-scrim px-2 py-px text-xs font-semibold text-on-media backdrop-blur-sm" dir="ltr">
              LV.{card.level}
            </span>
          ) : null}
          {card.count !== undefined ? (
            <span className="absolute bottom-1.5 left-2 flex items-center gap-1.5 text-sm font-bold text-on-media text-outline-dark" dir="ltr">
              {card.count}
              <Equalizer />
            </span>
          ) : null}
          {card.publicId !== undefined ? (
            <span className="absolute bottom-1.5 right-2 text-xs font-semibold text-on-media text-outline-dark" dir="ltr">
              ID:{card.publicId}
            </span>
          ) : null}
          {follow ? (
            <button
              type="button"
              aria-label={follow.followed ? "إلغاء متابعة الغرفة" : "متابعة الغرفة"}
              aria-pressed={follow.followed}
              disabled={follow.busy}
              onClick={(event) => { event.stopPropagation(); follow.onToggle(); }}
              className={`absolute left-1.5 top-1 grid size-8 place-items-center rounded-full bg-scrim backdrop-blur-sm ${follow.followed ? "text-like" : "text-on-media"}`}
            >
              <Heart className="size-[18px]" fill={follow.followed ? "currentColor" : "none"} />
            </button>
          ) : null}
        </div>
        {frame ? <img src={frame.art} alt="" className="pointer-events-none absolute inset-0 size-full drop-shadow-md" /> : null}
      </div>
      <button type="button" onClick={onOpen} disabled={!onOpen} className="mt-1.5 flex min-h-6 w-full items-center justify-start gap-1.5 px-1 text-right disabled:cursor-default" dir="rtl">
        {card.countryFlag ? <Flag country={card.countryFlag} /> : null}
        <span className="min-w-0 truncate text-[17px] font-medium tracking-[0.01em] text-ink" dir="auto">{card.title}</span>
      </button>
    </article>
  );
}

function PublishedBannerCarousel() {
  const [active, setActive] = useState(0);
  const pointerStart = useRef<number | null>(null);
  const banners = useQuery({
    queryKey: ["published-banners"],
    queryFn: async () => {
      // The home carousel is driven by the published catalog, not by the
      // asset-library section assignment. Only banners explicitly published
      // and enabled for the home screen are eligible for display.
      const { data: catalogRows, error: catalogError } = await supabase
        .from("app_catalog")
        .select("id,asset_id,enabled,home,publish_until,position,link")
        .eq("kind", "banner")
        .eq("enabled", true)
        .eq("home", true)
        .order("position", { ascending: true });
      if (catalogError) throw catalogError;
      const now = Date.now();
      const published = (catalogRows ?? []).filter((row) =>
        !row.publish_until || Date.parse(row.publish_until) > now
      );
      const ids = [...new Set(published.map((row) => row.asset_id).filter(Boolean))];
      if (!ids.length) return [] as { id: string; url: string; mime: string; link: string | null }[];
      const { data: assets, error: assetError } = await supabase
        .from("app_assets")
        .select("id,storage_path,mime_type")
        .in("id", ids)
        .eq("category", "banner")
        .eq("is_active", true);
      if (assetError) throw assetError;
      const byId = new Map((assets ?? []).filter((asset) => !!asset.storage_path).map((asset) => [asset.id, asset]));
      const ordered = published.flatMap((row) => {
        const asset = byId.get(row.asset_id);
        return asset ? [{ asset, link: typeof row.link === "string" ? row.link.trim() : "" }] : [];
      });
      if (!ordered.length) return [] as { id: string; url: string; mime: string; link: string | null }[];
      const { data: signed, error: signedError } = await supabase.storage
        .from("app-assets")
        .createSignedUrls(ordered.map(({ asset }) => asset.storage_path), 86400);
      if (signedError) throw signedError;
      const urlByPath = new Map((signed ?? []).map((item) => [item.path, item.signedUrl]));
      return ordered.flatMap(({ asset, link }) => {
        const url = urlByPath.get(asset.storage_path);
        return url ? [{ id: asset.id, url, mime: asset.mime_type ?? "", link: link || null }] : [];
      });
    },
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
  const items = banners.data ?? [];
  useEffect(() => {
    for (const item of items) {
      if (item.mime.toLowerCase().startsWith("video/")) continue;
      const image = new Image();
      image.decoding = "async";
      image.src = item.url;
    }
  }, [items]);
  useEffect(() => {
    if (items.length < 2) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % items.length), 5000);
    return () => window.clearInterval(timer);
  }, [items.length]);
  useEffect(() => {
    if (active >= items.length) setActive(0);
  }, [active, items.length]);
  if (!items.length) return null;
  const current = items[active];
  const swipe = (endX: number) => {
    const startX = pointerStart.current;
    pointerStart.current = null;
    if (startX === null || items.length < 2 || Math.abs(endX - startX) < 35) return;
    setActive((index) => (endX < startX ? (index + 1) % items.length : (index - 1 + items.length) % items.length));
  };
  return (
    <section className="mx-3 mt-2.5" aria-label="البنرات المنشورة">
      <div
        className="relative aspect-[674/196] touch-pan-y overflow-hidden rounded-2xl shadow-lg ring-1 ring-on-media/40"
        onPointerDown={(event) => { pointerStart.current = event.clientX; }}
        onPointerUp={(event) => swipe(event.clientX)}
        onPointerCancel={() => { pointerStart.current = null; }}
      >
        {current.link ? (
          <a data-app-external-destination="banner" href={current.link} target="_blank" rel="noopener noreferrer" aria-label="فتح رابط البنر" className="absolute inset-0 z-0 block">
            {current.mime.toLowerCase().startsWith("video/") ? (
              <video key={current.id} src={current.url} autoPlay muted playsInline loop className="size-full object-cover" />
            ) : (
              <img key={current.id} src={current.url} alt="" loading="eager" fetchPriority="high" decoding="async" draggable={false} className="size-full select-none object-cover" />
            )}
          </a>
        ) : current.mime.toLowerCase().startsWith("video/") ? (
          <video key={current.id} src={current.url} autoPlay muted playsInline loop className="size-full object-cover" />
        ) : (
          <img key={current.id} src={current.url} alt="" loading="eager" fetchPriority="high" decoding="async" draggable={false} className="size-full select-none object-cover" />
        )}
        {items.length > 1 ? (
          <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
            {items.map((item, index) => (
              <button key={item.id} type="button" aria-label={`عرض البنر ${index + 1}`} aria-current={index === active ? "true" : undefined}
                onClick={() => setActive(index)}
                className={`h-1.5 rounded-full transition-all ${index === active ? "w-5 bg-white" : "w-1.5 bg-white/55"}`} />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function PopularTab({ searchQuery = "" }: { searchQuery?: string }) {
  const [chip, setChip] = useState("شائع");
  const [playing, setPlaying] = useState(false);

  // Decided after mount: the server cannot read the visitor's motion setting.
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { openRoomEntry } = usePersistentRoom();

  const rooms = useQuery({ queryKey: keys.rooms, queryFn: fetchRooms });
  const roomDisplay = useQuery({
    queryKey: ["room-display-order"],
    queryFn: async () => {
      const { data, error } = await supabase.from("app_settings").select("value").eq("key", "room_display_order").maybeSingle();
      if (error) throw error;
      const value = data?.value && typeof data.value === "object" ? data.value as Record<string, unknown> : {};
      return {
        pinned: Array.isArray(value.pinned) ? value.pinned.filter((id): id is string => typeof id === "string") : [],
        order: Array.isArray(value.order) ? value.order.filter((id): id is string => typeof id === "string") : [],
      };
    },
    staleTime: 10_000,
  });
  const following = useQuery({ queryKey: keys.following(userId), queryFn: () => fetchFollowing(userId), enabled: !!user });
  const charismaTop = useQuery({ queryKey: ["ranking-preview", "charisma"], queryFn: () => fetchRankBoard("charisma"), refetchInterval: 30_000, staleTime: 0 });
  const giftsTop = useQuery({ queryKey: ["ranking-preview", "gifts"], queryFn: () => fetchRankBoard("gifts"), refetchInterval: 30_000, staleTime: 0 });
  const luckTop = useQuery({ queryKey: ["ranking-preview", "luck"], queryFn: () => fetchRankBoard("luck"), refetchInterval: 30_000, staleTime: 0 });
  const rankAvatars = { charisma: charismaTop.data ?? [], gifts: giftsTop.data ?? [], luck: luckTop.data ?? [] };

  useEffect(() => {
    const channel = supabase.channel("rooms-directory-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms" }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.rooms });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.rooms });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "room_members" }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.rooms });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["room-display-order"] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient]);
  const followedIds = new Set((following.data ?? []).map((f) => f.room_id));
  const toggle = useMutation({
    mutationFn: ({ roomId, follow }: { roomId: string; follow: boolean }) =>
      follow ? followRoom(userId, roomId) : unfollowRoom(userId, roomId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.following(userId) }),
  });

  const cards: Card[] = [
    ...(rooms.data ?? []).map((r) => ({
      key: String(r.room_uid ?? r.id),
      title: r.name,
      owner: r.owner?.display_name ?? "",
      avatar: r.owner?.avatar_url ?? mask,
      cover: r.cover_url ?? r.cover ?? null,
      roomId: r.id,
      ownerId: r.owner_id,
      privateRoom: r.room_type === "private",
      count: r.active_count ?? 0,
      country: r.owner?.country ?? r.country ?? null,
      countryFlag: countryFlagFor(r.owner?.country ?? r.country),
      publicId: Number.isSafeInteger(Number(r.room_uid)) && Number(r.room_uid) > 0 ? Number(r.room_uid) : undefined,
    })),
  ];

  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const idSearchMatch = normalizedSearch.match(/^(?:(user|room|uid|id|مستخدم|غرفة)\s*[:#-]\s*)?(\d+)$/i);
  const idSearchValue = idSearchMatch?.[2] ?? "";
  const idSearchKind = String(idSearchMatch?.[1] ?? "auto").toLowerCase();
  const exactIdSearch = useQuery({
    queryKey: ["directory-id-search", idSearchKind, idSearchValue],
    enabled: !!idSearchValue,
    staleTime: 15_000,
    queryFn: async () => {
      let matchedUser: { id: string; uid: number | null; public_id: string | null; display_name: string | null; name: string | null; username: string | null; avatar_url: string | null; avatar: string | null } | null = null;
      let matchedRoom: { id: string } | null = null;
      if (idSearchKind !== "room" && idSearchKind !== "غرفة") {
        const byUid = await supabase.from("profiles")
          .select("id,uid,public_id,display_name,name,username,avatar_url,avatar")
          .eq("uid", Number(idSearchValue)).maybeSingle();
        if (byUid.error) throw byUid.error;
        matchedUser = byUid.data;
        if (!matchedUser) {
          const byPublicId = await supabase.from("profiles")
            .select("id,uid,public_id,display_name,name,username,avatar_url,avatar")
            .eq("public_id", idSearchValue).maybeSingle();
          if (byPublicId.error) throw byPublicId.error;
          matchedUser = byPublicId.data;
        }
      }
      if (!matchedUser && idSearchKind !== "user" && idSearchKind !== "مستخدم" && idSearchKind !== "uid" && idSearchKind !== "id") {
        const byRoomUid = await supabase.from("rooms")
          .select("id").eq("room_uid", Number(idSearchValue)).eq("status", "active").maybeSingle();
        if (byRoomUid.error) throw byRoomUid.error;
        matchedRoom = byRoomUid.data;
      }
      return { user: matchedUser, roomId: matchedRoom?.id ?? null };
    },
  });
  const exactUser = idSearchMatch ? exactIdSearch.data?.user ?? null : null;
  const displayOrder = roomDisplay.data ?? { pinned: [], order: [] };
  const countryCards = chip === "شائع" ? cards : cards.filter(card => countryMatches(card.country, chip));
  const sortedCards = [...countryCards].sort((a, b) => {
    const aPinned = displayOrder.pinned.includes(a.key) ? 1 : 0;
    const bPinned = displayOrder.pinned.includes(b.key) ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;
    const aOrder = displayOrder.order.indexOf(a.key);
    const bOrder = displayOrder.order.indexOf(b.key);
    if (aPinned && bPinned && aOrder !== bOrder) return (aOrder < 0 ? Number.MAX_SAFE_INTEGER : aOrder) - (bOrder < 0 ? Number.MAX_SAFE_INTEGER : bOrder);
    return (b.count ?? 0) - (a.count ?? 0);
  });
  const visibleCards = idSearchMatch
    ? exactUser || exactIdSearch.isPending
      ? []
      : exactIdSearch.data?.roomId
        ? cards.filter((card) => card.roomId === exactIdSearch.data?.roomId)
        : []
    : normalizedSearch
      ? sortedCards.filter((card) =>
          card.title.toLocaleLowerCase().includes(normalizedSearch) ||
          card.owner.toLocaleLowerCase().includes(normalizedSearch)
        )
      : sortedCards;

  return (
    <>
      <PublishedBannerCarousel />

      <section className="relative mt-3 overflow-clip" dir="ltr" aria-label="القوائم">
        <div
          className={`flex w-max ${playing ? "cat-marquee" : ""}`}
          style={{ animationPlayState: playing ? "running" : "paused" }}
        >
          {[0, 1].map((copy) =>
            categories.map((c) => (
              <Link
                key={`${copy}-${c.title}`}
                to="/rank"
                search={c.search}
                aria-label={`ترتيب ${c.title}`}
                aria-hidden={copy === 1 ? true : undefined}
                tabIndex={copy === 1 ? -1 : undefined}
                className="relative me-1.5 w-[40vw] max-w-[190px] shrink-0"
              >
                <img src={c.art} alt="" className="block w-full drop-shadow-md" />
                <span className="absolute inset-x-0 top-[8%] text-center text-[clamp(11px,3.3vw,14px)] font-bold text-on-media text-outline-dark" dir="rtl">
                  {c.title}
                </span>
                <span className="absolute inset-x-[10%] bottom-[14%] top-[38%] flex items-center justify-center gap-[5%]">
                  {[0, 1, 2].map((place) => {
                    const entry = rankAvatars[c.key][place];
                    return <span key={place} className="frame-gold aspect-square h-[92%] rounded-full p-[2px] shadow-md">{entry?.avatar ? <img src={entry.avatar} alt={entry.name} title={entry.name} className="size-full rounded-full object-cover" /> : <span className="block size-full rounded-full bg-[var(--rank-green)]/70" />}</span>;
                  })}
                </span>
              </Link>
            )),
          )}
        </div>
        <button
          type="button"
          onClick={() => setPlaying((v) => !v)}
          className="absolute bottom-0 left-1 grid size-6 place-items-center rounded-full bg-scrim text-on-media backdrop-blur-sm"
          aria-label={playing ? "إيقاف حركة القوائم" : "تشغيل حركة القوائم"}
        >
          {playing ? <Pause className="size-3" fill="currentColor" /> : <Play className="size-3" fill="currentColor" />}
        </button>
      </section>

      <div className="relative mt-3">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 pl-16">
          {["شائع", ...countries].map((c) => {
            const active = c === chip;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setChip(c)}
                aria-pressed={active}
                className={`flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm ${
                  active ? "btn-gold" : "border border-white/40 bg-white/20 text-on-media text-outline-dark"
                }`}
              >
                {c === "شائع" ? <span aria-hidden="true">🔥</span> : <Flag country={countryFlagFor(c)} />}
                {c}
              </button>
            );
          })}
        </div>
        <div className="absolute inset-y-0 left-0 flex items-center bg-linear-to-r from-mint from-70% to-transparent pl-3 pr-4">
          <button type="button" aria-label="تصفية" className="btn-gold grid size-8 place-items-center rounded-full">
            <ListFilter className="size-4" strokeWidth={3} />
          </button>
        </div>
      </div>

      {exactUser ? (
        <section className="mt-3 px-3" aria-label="نتيجة البحث عن المستخدم">
          <button type="button" onClick={() => void navigate({ to: "/profile/$userId", params: { userId: exactUser.id } })} className="flex w-full items-center gap-3 rounded-2xl bg-surface/90 p-3 text-right shadow-md ring-1 ring-white/40">
            <ProfileAvatar userId={exactUser.id} src={exactUser.avatar_url ?? exactUser.avatar ?? mask} className="size-12 shrink-0 rounded-full ring-2 ring-gold" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-ink">{exactUser.display_name || exactUser.name || exactUser.username || "مستخدم"}</span>
              <span className="mt-1 block text-xs text-ink-soft" dir="ltr">ID:{exactUser.uid ?? exactUser.public_id ?? idSearchValue}</span>
            </span>
            <span className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">الملف الشخصي</span>
          </button>
        </section>
      ) : null}
      {idSearchMatch && exactIdSearch.isPending ? <p className="px-4 py-6 text-center text-sm text-on-media/80">جارٍ البحث عن المعرّف المطابق…</p> : null}

      <section className="mt-3 grid grid-cols-2 items-end gap-x-2.5 gap-y-3 px-3" aria-label="الغرف">
        {visibleCards.map((card, i) => {
          const roomId = card.roomId;
          const canFollow = roomId !== undefined && card.ownerId !== userId;
          const followed = roomId !== undefined && followedIds.has(roomId);
          return (
            <RoomCard
              key={card.key}
              card={card}
              rank={i < 3 ? i : null}
              onOpen={roomId ? () => {
                if (!user) { void navigate({ to: "/auth" }); return; }
                if (card.privateRoom) openRoomEntry(roomId);
                else void navigate({ to: "/room/$roomId", params: { roomId } });
              } : undefined}
              follow={
                canFollow && roomId !== undefined
                  ? {
                      followed,
                      busy: toggle.isPending,
                      onToggle: () => (user ? toggle.mutate({ roomId, follow: !followed }) : void navigate({ to: "/auth" })),
                    }
                  : null
              }
            />
          );
        })}
      </section>
      {normalizedSearch && (!idSearchMatch || !exactIdSearch.isPending) && !exactUser && visibleCards.length === 0 ? <p className="px-4 py-10 text-center text-sm text-on-media/80">{idSearchMatch ? "لا يوجد مستخدم أو غرفة بهذا المعرّف" : "لا توجد غرف مطابقة للبحث"}</p> : null}
    </>
  );
}
