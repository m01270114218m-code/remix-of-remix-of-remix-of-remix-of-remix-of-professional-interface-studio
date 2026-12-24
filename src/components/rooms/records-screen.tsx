import type { ReactNode } from "react";

import emptyArt from "@/assets/empty.webp";
import { ScreenHeader } from "./screen-header";

/** Shell of a record screen opened from «أنا» or the wallet. */
export function RecordsScreen({
  title,
  back,
  action,
  tinted = false,
  children,
}: {
  title: string;
  back?: "wallet";
  action?: ReactNode;
  tinted?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-stage">
      <main className="relative mx-auto min-h-dvh w-full max-w-[480px] bg-surface pb-[calc(env(safe-area-inset-bottom)+2rem)] font-sans text-ink">
        {tinted ? <div className="absolute inset-x-0 top-0 h-48 bg-linear-to-b from-teal/75 via-mint to-surface" /> : null}
        <div className="relative">
          <ScreenHeader title={title} action={action} {...(back ? { back } : {})} />
          {children}
        </div>
      </main>
    </div>
  );
}

export const recordTabsClass = "mt-4 grid grid-cols-2 text-center";

export function recordTabClass(active: boolean) {
  return `relative justify-self-center pb-3 text-lg ${active ? "font-bold text-ink" : "text-ink-soft"}`;
}

/** Marker under the open tab: a smile on the wallet records, a short bar elsewhere. */
export function TabMark({ smile = false }: { smile?: boolean }) {
  return smile ? (
    <svg viewBox="0 0 24 8" className="absolute bottom-0 left-1/2 h-2 w-6 -translate-x-1/2 text-teal" aria-hidden="true">
      <path d="M2 2 Q12 9 22 2" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  ) : (
    <span className="absolute bottom-0 left-1/2 h-1 w-6 -translate-x-1/2 rounded-full bg-ink" aria-hidden="true" />
  );
}

export function RecordsEmpty({ text, art }: { text: string; art?: ReactNode }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-6 text-center">
      {art ?? <img src={emptyArt} alt="" className="h-28 w-auto opacity-80" />}
      <p className="text-[15px] text-ink-soft">{text}</p>
    </div>
  );
}
