import { useId } from "react";

import { wealthTier } from "@/lib/wealth-catalog";

/** Account level badge. Its full metallic colour is selected from the user's level band. */
export function WealthEmblem({ level, className = "" }: { level: number; className?: string }) {
  const tier = wealthTier(level);
  const id = useId();
  const tone = (lightness: number, strength = 1) =>
    `oklch(${lightness} ${(tier.chroma * strength).toFixed(3)} ${tier.hue})`;
  const edge = tone(0.36, 0.9);
  const mid = tone(0.68, 1.1);
  const bright = tone(0.91, 0.75);
  const dark = tone(0.27, 0.8);
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={`شارة المستوى ${level}`}>
      <defs>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={bright} />
          <stop offset=".38" stopColor={mid} />
          <stop offset=".72" stopColor={edge} />
          <stop offset="1" stopColor={bright} />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tone(0.88, 0.8)} />
          <stop offset=".52" stopColor={tone(0.58, 1)} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".72" />
          <stop offset=".48" stopColor="#fff" stopOpacity=".12" />
          <stop offset="1" stopColor="#000" stopOpacity=".22" />
        </linearGradient>
        <filter id={`${id}-shadow`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#000" floodOpacity=".42" />
        </filter>
      </defs>
      <g filter={`url(#${id}-shadow)`}>
        <path d="M50 3 91 25 91 75 50 97 9 75 9 25Z" fill={`url(#${id}-rim)`} stroke={bright} strokeWidth="2" />
        <path d="M50 11 83 29 83 71 50 89 17 71 17 29Z" fill={`url(#${id}-face)`} stroke={dark} strokeWidth="2" />
        <path d="M50 11 83 29 50 49 17 29Z" fill={bright} opacity=".32" />
        <path d="M17 29 50 49 50 89 17 71Z" fill={dark} opacity=".18" />
        <path d="M83 29 50 49 50 89 83 71Z" fill={bright} opacity=".12" />
        <path d="M50 11 83 29 83 71 50 89 17 71 17 29Z" fill="none" stroke={`url(#${id}-shine)`} strokeWidth="2" />
        {tier.crown ? <path d="M35 31 39 21 46 28 50 17 54 28 61 21 65 31 61 36 39 36Z" fill={bright} stroke={edge} strokeWidth="1.5" strokeLinejoin="round" /> : null}
        <text x="50" y={tier.crown ? "66" : "62"} textAnchor="middle" dominantBaseline="middle" fill="#fff" stroke={dark} strokeWidth="2.5" paintOrder="stroke" fontSize={level >= 100 ? "25" : level >= 10 ? "31" : "39"} fontWeight="900" fontFamily="Arial, sans-serif">{level}</text>
      </g>
    </svg>
  );
}
