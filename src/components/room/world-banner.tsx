import { useEffect, useRef, useState } from "react";
import { Home } from "lucide-react";

import { giftTier } from "@/lib/room";
import { cn } from "@/lib/utils";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";

import { LUXURY_TIERS, type Gift } from "./data";
import { GiftVisual } from "./panels";

/** One luxury gift announced to every room; `total` is the coins spent on it. */
export type Broadcast = { id: number; from: string; img: string; to: string; toImg?: string; gift: Gift; qty: number; room: string; total: number };

const DESIGNS = [
  { cls: "", label: "فاخرة" },
  { cls: "world-banner-royal", label: "ملكية" },
  { cls: "world-banner-legend", label: "أسطورية" },
];

/** The raised golden strip that crosses the top of every room when a luxury gift is sent; its design follows the gift's value. */
export function WorldGiftBanner({ item, bannerUrl, bannerMime = "", width = 340, height = 80, speed = 1, durationSeconds = 10, position = "top", startNumber = 1, fields = ["gift_image", "sender", "gift_count"], onSwipe }: { item: Broadcast; bannerUrl?: string; bannerMime?: string; width?: number; height?: number; speed?: number; durationSeconds?: number; position?: string; startNumber?: number; fields?: string[]; onSwipe?: () => void }) {
  const touchStartX = useRef<number | null>(null);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    setExpired(false);
    const timer = window.setTimeout(() => setExpired(true), Math.max(1, durationSeconds) * 1000);
    return () => window.clearTimeout(timer);
  }, [item.id, durationSeconds]);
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
      <div style={{ height: `${Math.max(36, Math.min(260, height))}px` }} className={cn("relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-2xl py-1 pe-3 ps-1.5", !bannerUrl && "world-banner", !bannerUrl && design?.cls)}>
        {artwork}
        {!bannerUrl && <><span aria-hidden className="world-banner-gem absolute -start-1.5 top-1/2 size-3" /><span aria-hidden className="world-banner-gem absolute -end-1.5 top-1/2 size-3" /><span className="world-banner-tag absolute -top-2.5 start-1/2 rounded-full px-2.5 text-[9px] font-black leading-4">{design?.label}</span></>}
        {fields.includes("sender") ? <span className="relative z-10 flex shrink-0 -space-x-2 rtl:space-x-reverse">
          <img src={item.img} alt="" className="world-banner-photo relative size-10 rounded-full object-cover ring-2 ring-amber-300/80" />
          {item.toImg ? <img src={item.toImg} alt="" className="relative -ms-3 size-10 rounded-full object-cover ring-2 ring-emerald-950" /> : null}
        </span> : <span className="relative size-1 shrink-0" />}
        <span className="relative min-w-0 leading-tight">
          {fields.includes("sender") ? <span className="block truncate text-[11px] font-bold"><span className="world-banner-name">{item.from}</span> أرسل إلى <span className="world-banner-name">{item.to}</span></span> : null}
          <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[10px] text-foreground/80">
            <Home className="world-banner-name size-3 shrink-0" aria-hidden />
            <span className="truncate">{item.room}</span>
          </span>
        </span>
        <span className="relative flex shrink-0 items-center gap-0.5">
          {fields.includes("gift_image") ? <GiftVisual gift={item.gift} className={cn("gift-glow -my-3 text-4xl", tier === 3 ? "size-16" : "size-14")} /> : null}
          {fields.includes("gift_count") ? <span dir="ltr" className="combo-number text-xl font-black italic leading-none">×{Math.max(0, Math.floor(startNumber) - 1 + item.qty)}</span> : null}
        </span>
      </div>
    </div>
  );
}
