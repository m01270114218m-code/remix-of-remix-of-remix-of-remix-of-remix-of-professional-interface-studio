import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Home } from "lucide-react";

import { giftTier } from "@/lib/room";
import { cn } from "@/lib/utils";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";

import { LUXURY_TIERS, type Gift } from "./data";
import { GiftVisual } from "./panels";

/** One luxury gift announced to every room; `total` is the coins spent on it. */
export type Broadcast = { id: number; from: string; img: string; to: string; toImg?: string; gift: Gift; qty: number; room: string; total: number; lucky?: boolean; luckyMultiplier?: number; luckyWin?: number; sourceRoomId?: string };

const DESIGNS = [
  { cls: "", label: "فاخرة" },
  { cls: "world-banner-royal", label: "ملكية" },
  { cls: "world-banner-legend", label: "أسطورية" },
];

/** The raised golden strip that crosses the top of every room when a luxury gift is sent; its design follows the gift's value. */
export function WorldGiftBanner({ item, bannerUrl, bannerMime = "", soundUrl, width = 340, height = 80, speed = 1, durationSeconds = 10, position = "top", startNumber = 1, fields = ["gift_image", "sender", "gift_count"], onSwipe }: { item: Broadcast; bannerUrl?: string; bannerMime?: string; soundUrl?: string; width?: number; height?: number; speed?: number; durationSeconds?: number; position?: string; startNumber?: number; fields?: string[]; onSwipe?: () => void }) {
  const touchStartX = useRef<number | null>(null);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    setExpired(false);
    const timer = window.setTimeout(() => setExpired(true), Math.max(1, durationSeconds) * 1000);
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
      {item.lucky && Number(item.luckyWin ?? 0) > 0 && typeof document !== "undefined" ? createPortal(
        <div className="pointer-events-none fixed inset-0 z-[90] overflow-hidden" aria-hidden="true">
          <style>{`@keyframes unity-fullscreen-coin-fall{0%{transform:translate3d(0,-8vh,0) rotate(0deg);opacity:0}12%{opacity:1}100%{transform:translate3d(0,110vh,0) rotate(620deg);opacity:0}}`}</style>
          {Array.from({ length: 30 }, (_, index) => (
            <span key={index} className="absolute top-0 select-none text-xl drop-shadow-[0_2px_5px_rgba(0,0,0,.55)]"
              style={{ left: `${(index * 37 + 5) % 98}%`, animation: `unity-fullscreen-coin-fall ${2.2 + (index % 7) * 0.32}s linear ${(index % 10) * 0.19}s infinite` }}>🪙</span>
          ))}
        </div>,
        document.body,
      ) : null}
      <div
      role="status"
      aria-label="شريط الهدايا الفاخرة"
      data-tier={tier}
      className={cn("pointer-events-auto absolute z-20 touch-pan-y", item.id % 2 === 0 ? "animate-banner-pass" : "animate-banner-pass-reverse")}
      style={{
        width: `min(${Math.max(120, Math.min(420, width))}px, calc(100vw - 2.5rem))`,
        top: position === "center" ? "50%" : position === "bottom" ? "auto" : "0",
        bottom: position === "bottom" ? "0" : "auto",
        left: "50%",
        transform: position === "center" ? "translate(-50%, -50%)" : "translateX(-50%)",
        animationDuration: `${Math.max(0.25, 8 / Math.max(0.25, speed))}s`,
      }}
      onTouchStart={(event) => { touchStartX.current = event.changedTouches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => { const endX = event.changedTouches[0]?.clientX; if (touchStartX.current !== null && endX !== undefined && Math.abs(endX - touchStartX.current) > 36) onSwipe?.(); touchStartX.current = null; }}
    >
      <div style={{ height: `${Math.max(36, Math.min(260, height))}px`, boxSizing: "border-box" }} className={cn("relative grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5 overflow-hidden rounded-2xl py-1 pe-2 ps-1.5", !bannerUrl && "world-banner", !bannerUrl && design?.cls)}>
        {artwork}
        {!bannerUrl && <><span aria-hidden className="world-banner-gem absolute -start-1.5 top-1/2 size-3" /><span aria-hidden className="world-banner-gem absolute -end-1.5 top-1/2 size-3" /><span className="world-banner-tag absolute -top-2.5 start-1/2 rounded-full px-2.5 text-[9px] font-black leading-4">{design?.label}</span></>}
        {fields.includes("sender") ? <span className="relative z-10 flex shrink-0 -space-x-2 rtl:space-x-reverse">
          <img src={item.img} alt="" className="world-banner-photo relative size-8 shrink-0 rounded-full object-cover ring-2 ring-amber-300/80" />
          {item.toImg ? <img src={item.toImg} alt="" className="relative -ms-2 size-8 shrink-0 rounded-full object-cover ring-2 ring-emerald-950" /> : null}
        </span> : <span className="relative size-1 shrink-0" />}
        <span className="relative min-w-0 max-w-full overflow-hidden leading-tight">
          {fields.includes("sender") ? <span className="block min-w-0 max-w-full truncate text-[10px] font-bold"><span className="world-banner-name">{item.from}</span> أرسل إلى <span className="world-banner-name">{item.to}</span></span> : null}
          <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[10px] text-foreground/80">
            <Home className="world-banner-name size-3 shrink-0" aria-hidden />
            <span className="truncate">{item.room}</span>
            {item.lucky && item.luckyMultiplier ? <span className="shrink-0 rounded-full bg-amber-300/20 px-1.5 text-[9px] font-black text-amber-200" dir="ltr">×{item.luckyMultiplier}</span> : null}
            {item.lucky && item.luckyWin ? <span className="shrink-0 text-[9px] font-bold text-amber-200" dir="ltr">+{item.luckyWin.toLocaleString("en-US")}</span> : null}
          </span>
        </span>
        <span className="relative flex min-w-0 max-w-[76px] shrink items-center justify-end gap-0.5 overflow-hidden">
          {fields.includes("gift_image") ? <GiftVisual gift={item.gift} className={cn("gift-glow -my-2 max-h-11 max-w-11 shrink-0 text-3xl", tier === 3 ? "size-11" : "size-10")} /> : null}
          {fields.includes("gift_count") ? <span dir="ltr" className="combo-number max-w-8 shrink-0 truncate text-sm font-black italic leading-none">×{Math.max(0, Math.floor(startNumber) - 1 + item.qty)}</span> : null}
        </span>
      </div>
      </div>
    </>
  );
}
