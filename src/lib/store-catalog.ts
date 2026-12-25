export type Category = "frame" | "entry" | "bubble";
export type Item = { id: string; name: string; image: string; price: number; mediaType?: string; durationDays?: number | null };

export const STORE_DAYS = 7;
export const order: Category[] = ["frame", "entry", "bubble"];
export const CATEGORY_LABELS: Record<Category, string> = {
  frame: "الإطارات",
  entry: "الدخوليات",
  bubble: "فقاعات الدردشة",
};

/** A purchase needs a signed-in balance that covers the full price. */
export function canAfford(balance: number, price: number): boolean {
  return price > 0 && balance >= price;
}

/** Whole days left until an item or membership ends; zero once it has ended. */
export function daysLeft(expiresAt: string, now: number): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 86_400_000));
}
