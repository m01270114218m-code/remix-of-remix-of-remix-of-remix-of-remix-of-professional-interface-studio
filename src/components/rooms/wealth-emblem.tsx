import { useId } from "react";

import { wealthTier } from "@/lib/wealth-catalog";

/** The round wealth emblem: a gem on a coin, coloured by the level's band. */
export function WealthEmblem({ level, className = "" }: { level: number; className?: string }) {
  const tier = wealthTier(level);
  const id = useId();
  const tone = (lightness: number, strength = 1) => `oklch(${lightness} ${(tier.chroma * strength).toFixed(3)} ${tier.hue})`;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tone(0.96, 0.4)} />
          <stop offset="0.45" stopColor={tone(0.72)} />
          <stop offset="0.7" stopColor={tone(0.92, 0.5)} />
          <stop offset="1" stopColor={tone(0.55)} />
        </linearGradient>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tone(0.44, 0.7)} />
          <stop offset="1" stopColor={tone(0.26, 0.7)} />
        </linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tone(0.97, 0.3)} />
          <stop offset="0.5" stopColor={tone(0.76)} />
          <stop offset="1" stopColor={tone(0.5)} />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${id}r)`} />
      <circle cx="50" cy="50" r="39" fill={`url(#${id}f)`} />
      <path d="M25 35H75L50 78Z" fill={`url(#${id}g)`} stroke={tone(0.97, 0.2)} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M25 35H75L50 50Z" fill={tone(1, 0)} opacity="0.35" />
      {tier.crown ? <path d="M36 30L40 19L46 26L50 16L54 26L60 19L64 30Z" fill={tone(0.9, 0.6)} stroke={tone(0.5)} strokeWidth="1" strokeLinejoin="round" /> : null}
    </svg>
  );
}
