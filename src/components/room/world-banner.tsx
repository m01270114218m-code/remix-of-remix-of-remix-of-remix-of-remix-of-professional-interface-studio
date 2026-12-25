import { useRef } from "react";
import { Home } from "lucide-react";

import { cn } from "@/lib/utils";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";

import { LUXURY_TIERS, type Gift } from "./data";
import { GiftVisual } from "./panels";

/** One luxury gift announced to every room; `total` is the coins spent on it. */
export type Broadcast = { id: number; from: string; img: string; to: string; gift: Gift; qty: number; room: string; total: number };

/** The raised golden strip that crosses the top of every room when a luxury gift is sent; its design follows the gift's value. */
export function WorldGiftBanner({ item, bannerUrl, onSwipe }: { item: Broadcast; bannerUrl?: string; onSwipe?: () => void }) {
  const touchStartX = useRef<number | null>(null);
  const tier = Math.max(1, LUXURY_TIERS.filter((threshold) => item.total >= threshold).length);
  return (
    <div
      role="status"
      aria-label="شريط الهدايا الفاخرة"
      data-tier={tier}
      className={cn("pointer-events-auto absolute inset-x-5 top-0 z-20 touch-pan-y", item.id % 2 === 0 ? "animate-banner-pass" : "animate-banner-pass-reverse")}
      onTouchStart={(event) => { touchStartX.current = event.changedTouches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => { const endX = event.changedTouches[0]?.clientX; if (touchStartX.current !== null && endX !== undefined && Math.abs(endX - touchStartX.current) > 36) onSwipe?.(); touchStartX.current = null; }}
    >
      <div className="relative grid h-20 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 overflow-hidden rounded-2xl py-1 pe-3 ps-1.5">
        {bannerUrl ? <img src={bannerUrl} alt="" className="pointer-events-none absolute inset-0 size-full object-fill" /> : null}
        <img src={item.img} alt="" className="world-banner-photo relative size-11 shrink-0 rounded-full object-cover" />
        <span className="relative min-w-0 leading-tight">
          <span className="block truncate text-[11px] font-bold">
            <span className="world-banner-name">{item.from}</span> أرسل إلى <span className="world-banner-name">{item.to}</span>
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[10px] text-foreground/80">
            <Home className="world-banner-name size-3 shrink-0" aria-hidden />
            <span className="truncate">{item.room}</span>
          </span>
        </span>
        <span className="relative flex shrink-0 items-center gap-0.5">
          <GiftVisual gift={item.gift} className={cn("gift-glow -my-3 text-4xl", tier === 3 ? "size-16" : "size-14")} />
          <span dir="ltr" className="combo-number text-xl font-black italic leading-none">×{item.qty}</span>
        </span>
      </div>
    </div>
  );
}
