import arena from "@/assets/ev-arena.webp";
import center from "@/assets/ev-center.webp";
import magic from "@/assets/ev-magic.webp";
import winter from "@/assets/ev-winter.webp";

/** Banner pictures an event can use. */
export const EVENT_ART = {
  winter: { label: "الشتاء", src: winter },
  arena: { label: "ساحة المنافسة", src: arena },
  center: { label: "الجرس", src: center },
  magic: { label: "القلب الأزرق", src: magic },
} as const;

export type EventArt = keyof typeof EVENT_ART;

export function eventArt(key: string): string {
  return (EVENT_ART[key as EventArt] ?? EVENT_ART.winter).src;
}
