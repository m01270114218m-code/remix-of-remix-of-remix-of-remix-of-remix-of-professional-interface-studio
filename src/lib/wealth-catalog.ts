/** Total wealth needed to reach each level, Lv.1 first. Lv.2-11 and Lv.34-79 are placeholders until the real table is supplied. */
export const WEALTH_TOTALS: readonly number[] = [
  30000, 60000, 120000, 210000, 330000,
  480000, 660000, 870000, 1110000, 1380000,
  1680000, 1950000, 2400000, 2850000, 3600000,
  4500000, 6000000, 7500000, 9000000, 10500000,
  12000000, 15000000, 18000000, 21000000, 24000000,
  27000000, 30000000, 60000000, 90000000, 120000000,
  150000000, 180000000, 210000000, 270000000, 355000000,
  470000000, 610000000, 775000000, 970000000, 1190000000,
  1435000000, 1710000000, 2010000000, 2340000000, 2695000000,
  3075000000, 3485000000, 3920000000, 4380000000, 4870000000,
  5385000000, 5925000000, 6495000000, 7090000000, 7710000000,
  8360000000, 9035000000, 9735000000, 10465000000, 11220000000,
  12000000000, 12810000000, 13645000000, 14505000000, 15395000000,
  16310000000, 17255000000, 18225000000, 19220000000, 20245000000,
  21295000000, 22370000000, 23475000000, 24605000000, 25760000000,
  26945000000, 28155000000, 29390000000, 30655000000, 31950000000,
  33750000000, 35550000000, 37650000000, 39750000000, 41850000000,
  43950000000, 46200000000, 48450000000, 50700000000, 53100000000,
  55500000000, 57900000000, 60450000000, 63000000000, 65550000000,
  68250000000, 70950000000, 73650000000, 76500000000, 79500000000,
];
export const WEALTH_MAX_LEVEL = WEALTH_TOTALS.length;

/** The level a wealth value has reached; zero below the first threshold. */
export function wealthLevel(wealth: number): number {
  return WEALTH_TOTALS.filter((total) => wealth >= total).length;
}

/** Wealth still missing for the next level; null at the last level. */
export function wealthToNext(wealth: number): number | null {
  const next = WEALTH_TOTALS[wealthLevel(wealth)];
  return next === undefined ? null : next - wealth;
}

/** Rows of the level table: the level, its total and the step up to the next level. */
export const WEALTH_ROWS = WEALTH_TOTALS.map((total, i) => {
  const next = WEALTH_TOTALS[i + 1];
  return { level: i + 1, total, step: next === undefined ? null : next - total };
});

export const WEALTH_PRIVILEGES = [
  { label: "رمز المستوى", level: 1 },
  { label: "تأثير الدخول", level: 10 },
  { label: "حساب خاص", level: 20 },
] as const;

/** Each band of levels has its own emblem colour; the last band also wears a crown. */
export const WEALTH_TIERS = [
  { from: 0, name: "فضي", hue: 0, chroma: 0, crown: false },
  { from: 1, name: "برونزي", hue: 55, chroma: 0.09, crown: false },
  { from: 10, name: "زمردي", hue: 150, chroma: 0.14, crown: false },
  { from: 20, name: "ياقوتي", hue: 240, chroma: 0.15, crown: false },
  { from: 30, name: "بنفسجي", hue: 300, chroma: 0.17, crown: false },
  { from: 40, name: "وردي", hue: 350, chroma: 0.18, crown: false },
  { from: 50, name: "أحمر", hue: 25, chroma: 0.2, crown: false },
  { from: 60, name: "برتقالي", hue: 50, chroma: 0.18, crown: true },
  { from: 70, name: "ذهبي", hue: 90, chroma: 0.16, crown: true },
  { from: 80, name: "فيروزي", hue: 195, chroma: 0.13, crown: true },
  { from: 90, name: "ملكي", hue: 280, chroma: 0.22, crown: true },
] as const;

export type WealthTier = (typeof WEALTH_TIERS)[number];

/** The emblem band a level belongs to. */
export function wealthTier(level: number): WealthTier {
  return [...WEALTH_TIERS].reverse().find((t) => level >= t.from) ?? WEALTH_TIERS[0];
}
