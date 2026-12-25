import { Home } from "lucide-react";

import { giftTier } from "@/lib/room";
import { cn } from "@/lib/utils";

import { LUXURY_TIERS, type Gift } from "./data";
import { GiftVisual } from "./panels";

/** One luxury gift announced to every room; `total` is the coins spent on it. */
export type Broadcast = { id: number; from: string; img: string; to: string; gift: Gift; qty: number; room: string; total: number };

const DESIGNS = [
  { cls: "", label: "فاخرة" },
  { cls: "world-banner-royal", label: "ملكية" },
  { cls: "world-banner-legend", label: "أسطورية" },
];

/** The raised golden strip that crosses the top of every room when a luxury gift is sent; its design follows the gift's value. */
export function WorldGiftBanner({ item }: { item: Broadcast }) {
  const tier = Math.max(1, giftTier(item.total, LUXURY_TIERS));
  const design = DESIGNS[tier - 1] ?? DESIGNS[0];
  return (
    <div
      role="status"
      aria-label="شريط الهدايا الفاخرة"
      data-tier={tier}
      className={cn("pointer-events-none absolute inset-x-2 top-4 z-20 mx-auto max-w-[520px] overflow-hidden", item.id % 2 === 0 ? "animate-banner-pass" : "animate-banner-pass-reverse")}
    >
      <div className={cn("world-banner relative grid h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5 rounded-2xl py-1 pe-2 ps-1.5 sm:h-12 sm:gap-2 sm:pe-3", design?.cls)}>
        <span aria-hidden className="world-banner-shine absolute inset-0 overflow-hidden rounded-2xl" />
        <span aria-hidden className="world-banner-gem absolute -start-1.5 top-1/2 size-3" />
        <span aria-hidden className="world-banner-gem absolute -end-1.5 top-1/2 size-3" />
        <span className="world-banner-tag absolute -top-2.5 start-1/2 rounded-full px-2.5 text-[9px] font-black leading-4">{design?.label}</span>
        <img src={item.img} alt="" className="world-banner-photo relative size-8 shrink-0 rounded-full object-cover sm:size-9" />
        <span className="relative min-w-0 leading-tight">
          <span className="block truncate text-[10px] font-bold sm:text-[11px]">
            <span className="world-banner-name">{item.from}</span> أرسل إلى <span className="world-banner-name">{item.to}</span>
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[9px] text-foreground/80 sm:text-[10px]">
            <Home className="world-banner-name size-3 shrink-0" aria-hidden />
            <span className="truncate">{item.room}</span>
          </span>
        </span>
        <span className="relative flex shrink-0 items-center gap-0.5">
          <GiftVisual gift={item.gift} className={cn("gift-glow -my-3 text-3xl sm:text-4xl", tier === 3 ? "size-14 sm:size-16" : "size-12 sm:size-14")} />
          <span dir="ltr" className="combo-number text-lg font-black italic leading-none sm:text-xl">×{item.qty}</span>
        </span>
      </div>
    </div>
  );
}
