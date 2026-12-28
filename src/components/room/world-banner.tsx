import { useEffect, useRef, useState, type CSSProperties } from "react";

import { giftTier } from "@/lib/room";
import { cn } from "@/lib/utils";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { ProfileAvatar, UserBadges } from "@/components/rooms/bits";

import { LUXURY_TIERS, type Gift } from "./data";
import { Coin, GiftVisual } from "./panels";

/** One luxury gift strip rendered only in the room where the gift was sent. */
export type Broadcast = { id: number; from: string; img: string; fromId?: string; fromLevel?: number; toId?: string; toLevel?: number; to: string; toImg?: string; gift: Gift; qty: number; room: string; total: number; category?: "all" | "luck" | "famous"; lucky?: boolean; luckyMultiplier?: number; luckyWin?: number; sourceRoomId?: string; recipientIds?: string[] };

const DESIGNS = [
  { cls: "", label: "فاخرة" },
  { cls: "world-banner-royal", label: "ملكية" },
  { cls: "world-banner-legend", label: "أسطورية" },
];

/** The raised golden strip that crosses the top of every room when a luxury gift is sent; its design follows the gift's value. */
export function WorldGiftBanner({ item, bannerUrl, bannerMime = "", soundUrl, width = 460, height = 96, speed = 1, durationSeconds = 7, position = "top", startNumber = 1, chancePercent = 0, stackIndex = 0, onSwipe }: { item: Broadcast; bannerUrl?: string; bannerMime?: string; soundUrl?: string; width?: number; height?: number; speed?: number; durationSeconds?: number; position?: string; startNumber?: number; chancePercent?: number; stackIndex?: number; fields?: string[]; onSwipe?: () => void }) {
  const touchStartX = useRef<number | null>(null);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    setExpired(false);
    const timer = window.setTimeout(() => {
      setExpired(true);
      onSwipe?.();
    }, Math.max(1, durationSeconds) * 1000);
    const audio = soundUrl ? new Audio(soundUrl) : null;
    if (audio) { audio.volume = 0.85; void audio.play().catch(() => undefined); }
    return () => { window.clearTimeout(timer); if (audio) { audio.pause(); audio.currentTime = 0; } };
  }, [item.id, durationSeconds, soundUrl]);
  if (expired) return null;
  const tier = Math.max(1, giftTier(item.total, LUXURY_TIERS));
  const design = DESIGNS[tier - 1] ?? DESIGNS[0];
  const mime = bannerMime.toLowerCase();
  const artwork = bannerUrl
    ? mime.includes("svga")
      ? <SvgaAssetPlayer src={bannerUrl} className="pointer-events-none absolute inset-0 size-full" loops={0} muteAudio contentMode="AspectFit" />
      : mime.startsWith("video/")
        ? <video src={bannerUrl} autoPlay muted loop playsInline preload="metadata" className="pointer-events-none absolute inset-0 size-full object-fill" />
        : <img src={bannerUrl} alt="" className="pointer-events-none absolute inset-0 size-full object-fill" />
    : <span aria-hidden className="world-banner-shine absolute inset-0 overflow-hidden rounded-2xl" />;
  return (
    <>
      <div
      role="status"
      aria-label={item.lucky ? "شريط الحظ" : "شريط الهدية الفاخرة"}
      data-tier={tier}
      className={cn("pointer-events-auto absolute z-20 touch-pan-y", item.id % 2 === 0 ? "animate-banner-pass" : "animate-banner-pass-reverse")}
      style={{
        width: `min(${Math.max(120, Math.min(540, width))}px, calc(100vw - 0.5rem))`,
        top: position === "center" ? `calc(50% + ${stackIndex * 100}px)` : position === "bottom" ? "auto" : `${stackIndex * 100}px`,
        bottom: position === "bottom" ? `${stackIndex * 100}px` : "auto",
        left: "50%",
        transform: position === "center" ? "translate(-50%, -50%)" : "translateX(-50%)",
        "--banner-y": position === "center" ? "-50%" : "0%",
        willChange: "transform, opacity",
        animationDuration: `${Math.max(0.25, 8 / Math.max(0.25, speed))}s`,
      } as CSSProperties}
      onTouchStart={(event) => { touchStartX.current = event.changedTouches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => { const endX = event.changedTouches[0]?.clientX; if (touchStartX.current !== null && endX !== undefined && Math.abs(endX - touchStartX.current) > 36) onSwipe?.(); touchStartX.current = null; }}
    >
      <div style={{ height: `${Math.max(36, Math.min(120, height))}px`, boxSizing: "border-box" }} className={cn("relative grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 overflow-hidden rounded-2xl px-2 py-1", !bannerUrl && "world-banner", !bannerUrl && design?.cls)} dir="rtl">
        {artwork}
        {!bannerUrl && <><span aria-hidden className="world-banner-gem absolute start-1 top-1/2 size-2.5" /><span aria-hidden className="world-banner-gem absolute end-1 top-1/2 size-2.5" /><span className="world-banner-tag absolute start-2 top-1 rounded-full px-2 text-[8px] font-semibold leading-3">{design?.label}</span></>}
        {item.lucky && item.luckyWin ? <><style>{`@keyframes unity-strip-coin-fall{0%{transform:translate3d(0,-18px,0) rotate(0);opacity:0}15%{opacity:1}100%{transform:translate3d(0,100px,0) rotate(420deg);opacity:0}}`}</style><span className="pointer-events-none absolute inset-0 z-[5] overflow-hidden" aria-hidden="true">{Array.from({ length: 9 }, (_, index) => <span key={index} className="absolute top-0" style={{ left: ((index * 31 + 5) % 96) + "%", animation: "unity-strip-coin-fall " + (1.1 + (index % 4) * 0.2) + "s linear " + ((index % 5) * 0.13) + "s infinite" }}><Coin className="size-4 drop-shadow-[0_1px_3px_rgba(0,0,0,.7)]" /></span>)}</span></> : null}
        <span className="relative z-10 flex min-w-0 items-center gap-1.5 justify-self-stretch">
          <ProfileAvatar userId={item.fromId} src={item.img} className="world-banner-photo size-8 shrink-0 rounded-full ring-2 ring-amber-300/80" />
          <span className="min-w-0 overflow-hidden text-right leading-tight">
            <span className="block truncate text-[11px] font-medium"><span className="world-banner-name">{item.from}</span></span>
            <span className="block truncate text-[10px] text-foreground/85">المرسل</span><UserBadges userId={item.fromId} level={Number(item.fromLevel ?? 0)} className="mt-0.5 flex-nowrap gap-0.5 [&_li:first-child]:h-4 [&_li:first-child]:px-1 [&_li:first-child]:text-[9px] [&_li:first-child_img]:size-4 [&_li:not(:first-child)]:size-4 [&_li:not(:first-child)_img]:size-4" />
          </span>
        </span>
        <span className="relative z-10 flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-center">
          {item.lucky ? <>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-[12px] font-semibold text-amber-100" dir="ltr"><Coin className="size-4" />+{Number(item.luckyWin ?? 0).toLocaleString("en-US")}</span>
            <span className="text-[10px] font-medium text-white">عملات مستردة {item.luckyMultiplier ? "×" + item.luckyMultiplier : ""}</span>
            <span className="max-w-[104px] truncate text-[9px] font-medium text-white/85">{item.gift.name}</span>
            <span className="max-w-[104px] truncate text-[8px] text-white/75">{item.room}</span>
            {chancePercent > 0 ? <span className="rounded-full bg-amber-300/25 px-1.5 text-[8px] font-black text-amber-100" dir="ltr">{chancePercent}% فرصة الفوز</span> : null}
          </> : <>
            <GiftVisual gift={item.gift} className={cn("gift-glow size-12 max-h-12 max-w-12 shrink-0 text-4xl", tier === 3 && "size-12")} />
            <span className="max-w-[104px] truncate text-[10px] font-medium text-white drop-shadow">{item.gift.name}</span>
            <span className="max-w-[104px] truncate text-[8px] text-white/75">{item.room}</span>
            <span dir="ltr" className="combo-number max-w-16 truncate text-base font-semibold italic leading-none">×{Math.max(0, Math.floor(startNumber) - 1 + item.qty)}</span>
          </>}
        </span>
        <span className="relative z-10 flex min-w-0 items-center justify-end gap-1.5 justify-self-stretch">
          <span className="min-w-0 overflow-hidden text-left leading-tight">
            <span className="block truncate text-[11px] font-medium"><span className="world-banner-name">{item.to}</span></span>
            <span className="block truncate text-[10px] text-foreground/85">المستلم</span><UserBadges userId={item.toId} level={Number(item.toLevel ?? 0)} className="mt-0.5 flex-nowrap justify-end gap-0.5 [&_li:first-child]:h-4 [&_li:first-child]:px-1 [&_li:first-child]:text-[9px] [&_li:first-child_img]:size-4 [&_li:not(:first-child)]:size-4 [&_li:not(:first-child)_img]:size-4" />
          </span>
          {item.toImg ? <ProfileAvatar userId={item.toId} src={item.toImg} className="size-8 shrink-0 rounded-full ring-2 ring-emerald-300/80" /> : <span className="size-8 shrink-0 rounded-full bg-black/25 ring-2 ring-emerald-300/60" />}
        </span>
      </div>
      </div>
    </>
  );
}
