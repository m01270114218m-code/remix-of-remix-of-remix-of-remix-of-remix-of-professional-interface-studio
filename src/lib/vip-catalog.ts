import vip1 from "@/assets/vip-1.webp";
import vip10 from "@/assets/vip-10.webp";
import vip2 from "@/assets/vip-2.webp";
import vip3 from "@/assets/vip-3.webp";
import vip4 from "@/assets/vip-4.webp";
import vip5 from "@/assets/vip-5.webp";
import vip6 from "@/assets/vip-6.webp";
import vip7 from "@/assets/vip-7.webp";
import vip8 from "@/assets/vip-8.webp";
import vip9 from "@/assets/vip-9.webp";

export const VIP_DAYS = 30;

/** The ten VIP levels: price in gold coins for 30 days, emblem and the hue that tints the screen. */
export const VIP_LEVELS = [
  { level: 1, price: 800000, emblem: vip1, hue: 40 },
  { level: 2, price: 2000000, emblem: vip2, hue: 190 },
  { level: 3, price: 5000000, emblem: vip3, hue: 235 },
  { level: 4, price: 10000000, emblem: vip4, hue: 55 },
  { level: 5, price: 18000000, emblem: vip5, hue: 90 },
  { level: 6, price: 30000000, emblem: vip6, hue: 258 },
  { level: 7, price: 42000000, emblem: vip7, hue: 305 },
  { level: 8, price: 54000000, emblem: vip8, hue: 22 },
  { level: 9, price: 66000000, emblem: vip9, hue: 150 },
  { level: 10, price: 78000000, emblem: vip10, hue: 85 },
] as const;

export type VipLevel = (typeof VIP_LEVELS)[number];

export function vipLevel(level: number): VipLevel {
  return VIP_LEVELS.find((v) => v.level === level) ?? VIP_LEVELS[0];
}

export function vipEmblem(level: number): string | null {
  return VIP_LEVELS.find((v) => v.level === level)?.emblem ?? null;
}

/** Shown for every level under «تأثير الامتياز». */
export const VIP_EFFECTS = ["title", "frame", "entry", "card", "bubble"] as const;
export type VipEffect = (typeof VIP_EFFECTS)[number];
export const VIP_EFFECT_LABEL: Record<VipEffect, string> = {
  title: "لقب VIP",
  frame: "الإطار الحصري",
  entry: "تأثير الدخول الرائع",
  card: "بطاقة مميزة",
  bubble: "فقاعة الدردشة",
};

/** «المزيد من الامتيازات»: each one opens at a level and stays open on every higher level. */
export const VIP_PRIVILEGES = [
  { id: "gift", label: "هدية الامتياز", from: 1 },
  { id: "priority", label: "عرض الأولوية في الغرفة", from: 1 },
  { id: "birthday", label: "هدية عيد ميلاد", from: 2 },
  { id: "special-gift", label: "غاسل هدية خاصة", from: 2 },
  { id: "stealth", label: "خلسة غامضة", from: 3 },
  { id: "ride", label: "الركوبة النادرة", from: 3 },
  { id: "discount", label: "خصم المتجر", from: 4 },
  { id: "no-strangers", label: "ارفض الاتصال من الغرباء", from: 5 },
  { id: "gif-avatar", label: "صورة GIF رمزية", from: 5 },
  { id: "gif-cover", label: "صورة خلفية GIF", from: 6 },
  { id: "no-kick", label: "الوقاية من الطرد", from: 7 },
  { id: "no-ban", label: "مضاد للحظر", from: 8 },
  { id: "horn", label: "بوق الخادم بالكامل", from: 9 },
  { id: "name", label: "غاسل اسم", from: 10 },
] as const;

export type VipPrivilegeId = (typeof VIP_PRIVILEGES)[number]["id"];

export function privilegesAt(level: number): VipPrivilegeId[] {
  return VIP_PRIVILEGES.filter((p) => p.from <= level).map((p) => p.id);
}

export type VipPurchase = "ok" | "lower" | "short";

/** A level can be bought when the balance covers it and no higher level is still running. */
export function checkVipPurchase(balance: number, level: number, currentLevel: number, price = vipLevel(level).price): VipPurchase {
  if (currentLevel > level) return "lower";
  return balance >= price ? "ok" : "short";
}
