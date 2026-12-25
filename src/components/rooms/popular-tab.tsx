import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, ListFilter, Pause, Play } from "lucide-react";

import banner from "@/assets/banner.webp";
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

const eventBanner = "https://hush-and-holler-hall.lovable.app/__l5e/assets-v1/e79ea1b1-560d-47b0-9a3b-40257ae3361b/event.jpg";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { fetchFollowing, fetchRooms, followRoom, keys, unfollowRoom } from "@/lib/rooms-data";
import { Equalizer, Flag, LetterTile, ProfileAvatar, type Country } from "./bits";

const countries = [{ label: "مصر", flag: "🇪🇬" }, { label: "اليمن", flag: "🇾🇪" }, { label: "الجزائر", flag: "🇩🇿" }, { label: "الإمارات", flag: "🇦🇪" }, { label: "الأردن", flag: "🇯🇴" }, { label: "السعودية", flag: "🇸🇦" }, { label: "العراق", flag: "🇮🇶" }, { label: "المغرب", flag: "🇲🇦" }];
const countryCode = (value?: string | null): Country | null => ({ "🇪🇬": "eg", "🇩🇿": "dz", "🇦🇪": "ae", "🇯🇴": "jo", "🇾🇪": "ye", "🇸🇦": "sa", "🇮🇶": "iq", "🇲🇦": "ma" } as Record<string, Country>)[value ?? ""] ?? null;

const categories = [
  { title: "الكاريزما", art: catBlue, avatars: [mask, mask, woman], search: {} },
  { title: "ارسال الهدايا", art: catGold, avatars: [man, null, mask], search: { type: "gifts" } },
  { title: "الحظ", art: catTeal, avatars: [null, mask, man], search: { type: "luck" } },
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
  country?: string | null;
  onlineCount?: number;
  supportTotal?: number;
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
            <img src={card.cover} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <LetterTile letter={card.title.charAt(0)} className="size-full text-6xl" />
          )}
          <span className="absolute inset-x-0 top-0 h-2/5 bg-linear-to-b from-scrim to-transparent" />
          <span className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-scrim to-transparent" />
          <span
            className={`absolute top-1.5 truncate text-sm font-bold text-on-media text-outline-dark ${follow ? "left-10" : "left-2"} ${frame ? "right-8" : "right-2"}`}
          >
            {card.title}
          </span>
          {card.level !== undefined ? (
            <span className="absolute right-2 top-8 rounded-full bg-scrim px-2 py-px text-xs font-semibold text-on-media backdrop-blur-sm" dir="ltr">
              LV.{card.level}
            </span>
          ) : null}
          {(card.onlineCount ?? 0) > 0 ? (
            <span className="absolute bottom-1.5 left-2 flex items-center gap-1.5 text-sm font-bold text-on-media text-outline-dark" dir="ltr">
              {card.onlineCount}
              <Equalizer />
            </span>
          ) : null}
          {(card.supportTotal ?? 0) > 0 ? (
            <span className="absolute bottom-1.5 right-2 rounded-full bg-scrim/85 px-1.5 py-0.5 text-[10px] font-bold text-gold-light" dir="ltr">دعم {Number(card.supportTotal).toLocaleString("en-US")}</span>
          ) : card.publicId !== undefined ? (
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
      <div className="mt-1.5 flex min-w-0 items-center gap-1.5 px-1">
        <ProfileAvatar userId={card.ownerId} src={card.avatar} className="size-6 rounded-full ring-1 ring-gold" />
        {countryCode(card.country) ? <Flag country={countryCode(card.country)!} /> : null}
        <span className="min-w-0 truncate text-[13px] font-semibold text-on-media text-outline-dark">{card.title}</span>
      </div>
    </article>
  );
}

export function PopularTab() {
  const [chip, setChip] = useState("شائع");
  const [sort, setSort] = useState<"new" | "support" | "online">("new");
  const [playing, setPlaying] = useState(false);
  const [bannerIndex, setBannerIndex] = useState(0);
  const bannerTouchStart = useRef<number | null>(null);
  const bannerImages = [banner, eventBanner];

  // Respect reduced-motion preferences; otherwise rotate the banner every five seconds.
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPlaying(!reduced);
    if (reduced) return;
    const timer = window.setInterval(() => setBannerIndex((index) => (index + 1) % bannerImages.length), 5000);
    return () => window.clearInterval(timer);
  }, []);
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const rooms = useQuery({ queryKey: keys.rooms, queryFn: fetchRooms });
  const following = useQuery({ queryKey: keys.following(userId), queryFn: () => fetchFollowing(userId), enabled: !!user });

  useEffect(() => {
    const channel = supabase.channel("rooms-directory-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms" }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.rooms });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.rooms });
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
      key: r.id,
      title: r.name,
      owner: r.owner?.display_name ?? "",
      avatar: r.owner?.avatar_url ?? mask,
      cover: r.cover_url ?? r.cover ?? null,
      roomId: r.id,
      ownerId: r.owner_id,
      country: r.country ?? r.owner?.country ?? null,
      onlineCount: r.onlineCount ?? 0,
      supportTotal: r.supportTotal ?? 0,
    })),
  ];

  const selectedCountry = countries.find((country) => country.label === chip)?.flag;
  const visibleCards = cards.filter((card) => !selectedCountry || card.country === selectedCountry);
  const sortedCards = [...visibleCards].sort((a, b) => sort === "support" ? (b.supportTotal ?? 0) - (a.supportTotal ?? 0) : sort === "online" ? (b.onlineCount ?? 0) - (a.onlineCount ?? 0) : 0);

  return (
    <>
      <section className="mx-3 mt-2.5" aria-label="فعالية مغامرة سحر عيد الميلاد">
        <div
          className="relative aspect-[674/196] overflow-hidden rounded-2xl shadow-lg ring-1 ring-on-media/40 touch-pan-y"
          dir="ltr"
          onTouchStart={(event) => { bannerTouchStart.current = event.touches[0]?.clientX ?? null; }}
          onTouchEnd={(event) => {
            const start = bannerTouchStart.current;
            const end = event.changedTouches[0]?.clientX;
            bannerTouchStart.current = null;
            if (start === null || end === undefined || Math.abs(end - start) < 35) return;
            setBannerIndex((index) => (index + (end < start ? 1 : bannerImages.length - 1)) % bannerImages.length);
          }}
        >
          <img src={bannerImages[bannerIndex]} alt="" className="size-full object-cover object-left transition-opacity duration-300" />
          <h2
            className="absolute inset-y-0 right-[6%] flex flex-col items-center justify-center font-title text-[clamp(20px,7.5vw,38px)] leading-[1.05] text-gold-shine"
            dir="rtl"
          >
            <span>مغامرة سحر</span>
            <span>عيد الميلاد</span>
          </h2>
          <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5" aria-hidden="true">
            {bannerImages.map((_, i) => (
              <button key={i} type="button" aria-label={`عرض الإعلان ${i + 1}`} onClick={() => setBannerIndex(i)} className={`h-1.5 rounded-full bg-on-media transition-all ${i === bannerIndex ? "w-5" : "w-1.5 opacity-55"}`} />
            ))}
          </div>
        </div>
      </section>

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
                  {c.avatars.map((a, i) => (
                    <span key={i} className="frame-gold aspect-square h-[92%] rounded-full p-[2px] shadow-md">
                      {a ? (
                        <img src={a} alt="" className="size-full rounded-full object-cover" />
                      ) : (
                        <span className="block size-full rounded-full bg-[var(--rank-green)]/70" />
                      )}
                    </span>
                  ))}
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
          {["شائع", ...countries.map((country) => country.label)].map((c) => {
            const active = c === chip;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setChip(c)}
                aria-pressed={active}
                className={`flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm ${
                  active ? "btn-gold" : "border border-black/20 bg-white/65 text-black shadow-sm"
                }`}
              >
                {c === "شائع" ? <span aria-hidden="true">🔥</span> : <span aria-hidden="true">{countries.find((country) => country.label === c)?.flag}</span>}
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

      <div className="mt-2 flex items-center gap-2 px-3" role="group" aria-label="ترتيب الغرف">
        {[{ id: "new", label: "كل الغرف" }, { id: "support", label: "الأعلى دعماً" }, { id: "online", label: "المتواجدون" }].map((item) => (
          <button key={item.id} type="button" onClick={() => setSort(item.id as "new" | "support" | "online")} aria-pressed={sort === item.id} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${sort === item.id ? "btn-gold" : "border border-black/15 bg-white/65 text-black shadow-sm"}`}>{item.label}</button>
        ))}
      </div>
      <section className="mt-3 grid grid-cols-2 items-end gap-x-2.5 gap-y-3 px-3" aria-label="الغرف">
        {sortedCards.map((card, i) => {
          const roomId = card.roomId;
          const canFollow = roomId !== undefined && card.ownerId !== userId;
          const followed = roomId !== undefined && followedIds.has(roomId);
          return (
            <RoomCard
              key={card.key}
              card={card}
              rank={i < 3 ? i : null}
              onOpen={roomId ? () => void navigate({ to: "/room/$roomId", params: { roomId } }) : undefined}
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
      {sortedCards.length === 0 ? <p className="px-4 py-10 text-center text-sm text-on-media/80">لا توجد غرف في هذه الدولة حتى الآن</p> : null}
    </>
  );
}
