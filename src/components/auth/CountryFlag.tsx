import {
  AE,
  BH,
  DJ,
  DZ,
  EG,
  IQ,
  JO,
  KM,
  KW,
  LB,
  LY,
  MA,
  MR,
  OM,
  PS,
  QA,
  SA,
  SD,
  SO,
  SY,
  TN,
  TR,
  YE,
} from "country-flag-icons/react/3x2";
import type { ComponentType } from "react";

import { cn } from "@/lib/utils";

const FLAGS: Record<string, ComponentType<{ className?: string }>> = {
  AE,
  BH,
  DJ,
  DZ,
  EG,
  IQ,
  JO,
  KM,
  KW,
  LB,
  LY,
  MA,
  MR,
  OM,
  PS,
  QA,
  SA,
  SD,
  SO,
  SY,
  TN,
  TR,
  YE,
};

/** A drawn flag (same on every phone, unlike emoji flags) in a small rounded frame. */
export function CountryFlag({ code, className }: { code: string; className?: string }) {
  const Flag = FLAGS[code];
  if (!Flag) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block aspect-3/2 shrink-0 overflow-hidden rounded-[5px] shadow-md ring-1 ring-foreground/20",
        className,
      )}
    >
      <Flag className="size-full" />
    </span>
  );
}
