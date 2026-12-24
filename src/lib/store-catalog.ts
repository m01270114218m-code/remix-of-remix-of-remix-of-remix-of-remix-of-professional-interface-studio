import bubbleGreen from "@/assets/bubble-green.webp";
import bubblePink from "@/assets/bubble-pink.webp";
import bubblePurple from "@/assets/bubble-purple.webp";
import entryCarriage from "@/assets/entry-carriage.webp";
import entryRed from "@/assets/entry-red.webp";
import frameGreen from "@/assets/frame-green.webp";
import frameOrange from "@/assets/frame-orange.webp";
import framePurple from "@/assets/frame-purple.webp";
import frameRainbow from "@/assets/frame-rainbow.webp";
import frameRed from "@/assets/frame-red.webp";
import frameTeal from "@/assets/frame-teal.webp";
import gateCrown from "@/assets/gate-crown.webp";
import gateDragon from "@/assets/gate-dragon.webp";
import gateTiger from "@/assets/gate-tiger.webp";
import entryGold from "@/assets/gift-car.webp";
import pageNight from "@/assets/page-night.webp";
import pagePalace from "@/assets/page-palace.webp";
import pageRose from "@/assets/page-rose.webp";

export type Category = "frame" | "entry" | "gate" | "page" | "bubble";
export type Item = { id: string; name: string; image: string; price: number; mediaType?: string; durationDays?: number | null };

export const STORE_DAYS = 7;

export const catalog: Record<Category, { label: string; items: [Item, ...Item[]] }> = {
  frame: {
    label: "الإطارات",
    items: [
      { id: "frame-teal", name: "إطار الفهود", image: frameTeal, price: 99999 },
      { id: "frame-orange", name: "إطار النمور", image: frameOrange, price: 119999 },
      { id: "frame-green", name: "إطار الخيول", image: frameGreen, price: 89999 },
      { id: "frame-purple", name: "إطار التنين", image: framePurple, price: 39999 },
      { id: "frame-red", name: "إطار الأسود", image: frameRed, price: 149999 },
      { id: "frame-rainbow", name: "إطار الألوان", image: frameRainbow, price: 59999 },
    ],
  },
  entry: {
    label: "الدخوليات",
    items: [
      { id: "entry-gold", name: "السيارة الذهبية", image: entryGold, price: 199999 },
      { id: "entry-red", name: "سيارة اللهب", image: entryRed, price: 249999 },
      { id: "entry-carriage", name: "العربة الملكية", image: entryCarriage, price: 299999 },
    ],
  },
  gate: {
    label: "مدخل",
    items: [
      { id: "gate-tiger", name: "مدخل النمر", image: gateTiger, price: 49999 },
      { id: "gate-dragon", name: "مدخل التنين", image: gateDragon, price: 69999 },
      { id: "gate-crown", name: "مدخل التاج", image: gateCrown, price: 89999 },
    ],
  },
  page: {
    label: "خلفية الصفحة",
    items: [
      { id: "page-night", name: "ليلة الهلال", image: pageNight, price: 29999 },
      { id: "page-palace", name: "قصر الصحراء", image: pagePalace, price: 34999 },
      { id: "page-rose", name: "حديقة الورد", image: pageRose, price: 44999 },
    ],
  },
  bubble: {
    label: "اطار الفقاعة",
    items: [
      { id: "bubble-green", name: "فقاعة الزمرد", image: bubbleGreen, price: 19999 },
      { id: "bubble-pink", name: "فقاعة الورد", image: bubblePink, price: 24999 },
      { id: "bubble-purple", name: "فقاعة الملوك", image: bubblePurple, price: 29999 },
    ],
  },
};

export const order: Category[] = ["frame", "entry", "gate", "page", "bubble"];


const byId = new Map(order.flatMap((category) => catalog[category].items.map((item) => [item.id, { item, category }] as const)));

export function findStoreItem(id: string) {
  return byId.get(id) ?? null;
}

/** A purchase needs a signed-in balance that covers the full price. */
export function canAfford(balance: number, price: number): boolean {
  return price > 0 && balance >= price;
}

/** Whole days left until an item or membership ends; zero once it has ended. */
export function daysLeft(expiresAt: string, now: number): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 86_400_000));
}
