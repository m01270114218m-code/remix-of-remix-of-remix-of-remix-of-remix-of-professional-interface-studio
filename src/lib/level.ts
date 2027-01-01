// Level page content (Arabic) and its progress rules.

export const TAB_KEYS = ["wealth", "charm", "active", "game"] as const;
export type TabKey = (typeof TAB_KEYS)[number];

export const TAB_LABELS = ["الثروة", "السحر", "النشاط", "الألعاب"] as const;
export const PAGE_COLORS = ["#2B1106", "#33042A", "#050D36", "#19062B"] as const;

export const PAGE_TITLE = "مستواي";
export const CURRENT_EXPERIENCE = "النقاط الحالية";
export const NEXT_LEVEL_EXPERIENCE = "النقاط المطلوبة للوصول للمستوى التالي";

/** Short level label on the avatar badge and under the bar. */
export const levelLabel = (level: number) => `مستوى .${level}`;

export const LEVEL_RANGES = [
  "1-10",
  "11-20",
  "21-30",
  "31-40",
  "41-50",
  "51-60",
  "61-70",
  "71-80",
  "81-90",
  "91-99",
  "100",
] as const;

export const GAME_TITLES = [
  "مبتدئ",
  "برونز",
  "فضة",
  "ذهب",
  "بلاتين",
  "ألماس",
  "نجمة",
  "تاج",
  "مستر",
  "جراند ماستر",
  "ملك",
  "أسطورة",
] as const;

export const LIST_TITLES = ["المستوى", "لقب اللعبة", "أيقونة المستوى", "تأثير الدخول"] as const;

export const MY_LEVEL_TITLES = TAB_LABELS;

export const DESCRIPTION_TITLES = [
  "وصف مستوى الثروة",
  "وصف مستوى السحر",
  "وصف مستوى النشاط",
  "وصف مستوى الألعاب",
] as const;

export const DESCRIPTIONS = [
  "تحصل على نقطة خبرة ثروة واحدة لكل هدية بقيمة 10 كوينز. قم بترقية مستوى الثروة لفتح الأيقونات الحصرية وتأثيرات الدخول المميزة. يمكنك رفع الصور الرمزية المتحركة والحصول على دعم مخصص عندما يكون مستوى الثروة ≥35.",
  "عند استلام هدية مكونة من 10 عملات ذهبية، تزداد نقطة خبرة جاذبية واحدة. برفع المستوى، يمكنك فتح المزيد من الأيقونات الحصرية وتأثيرات الدخول الرائعة.",
  "يمكنك الحصول على 10 نقاط خبرة نشاط بعد البقاء متصلاً لمدة ساعة واحدة، وبرفع المستوى تفتح المزيد من الأيقونات الحصرية وتأثيرات الدخول المميزة.",
  "في كل مرة تراهن فيها 10 عملات ذهبية داخل اللعبة، ستحصل على نقطة خبرة لعبة واحدة. برفع المستوى، تفتح المزيد من الأيقونات الحصرية وتأثيرات الدخول الرائعة.",
] as const;

export type LevelInfo = {
  level: number;
  next_level: number;
  /** Current experience. */
  current: number;
  /** Experience where the current level starts. */
  low: number;
  /** Experience where the next level starts. */
  next: number;
};

export type LevelData = Record<TabKey, LevelInfo>;

/** Safe empty state until the authenticated Yaman account sends its real progress. */
export const SAMPLE_LEVELS: LevelData = {
  wealth: { level: 1, next_level: 2, current: 0, low: 0, next: 1500000 },
  charm: { level: 1, next_level: 2, current: 0, low: 0, next: 1500000 },
  active: { level: 1, next_level: 2, current: 0, low: 0, next: 1500000 },
  game: { level: 1, next_level: 2, current: 0, low: 0, next: 1500000 },
};

/** Share of the way from the current level to the next, 0 to 100; a level-100 bar is full. */
export function progressPercent(info: LevelInfo): number {
  if (info.level === 100) return 100;
  const span = info.next - info.low;
  if (span <= 0) return 0;
  return Math.min(100, Math.max(0, ((info.current - info.low) / span) * 100));
}

/** Where the round marker sits on the bar: 4 points behind the fill, 96% at level 100. */
export function markerPercent(info: LevelInfo): number {
  return info.level === 100 ? 96 : progressPercent(info) - 4;
}

/** Index into GAME_TITLES: 0 with no game experience, 11 at level 100, else one per ten levels. */
export function gameTitleIndex(info: LevelInfo): number {
  if (info.current === 0) return 0;
  const level = info.level || 1;
  return level >= 100 ? 11 : Math.max(1, Math.ceil(level / 10));
}

/** A game level with no experience shows as LV.0 heading to LV.1. */
export function displayLevels(tab: number, info: LevelInfo): { level: number; next: number } {
  if (tab === 3 && info.current === 0) return { level: 0, next: 1 };
  return { level: info.level, next: info.next_level };
}

/** Original icon bands: level 100 has its own final artwork (index 10). */
export function levelIconIndex(level: number): number {
  if (level >= 100) return 10;
  return Math.max(0, Math.min(9, Math.floor((Math.max(1, level) - 1) / 10)));
}
