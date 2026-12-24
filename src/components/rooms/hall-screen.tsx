import type { ReactNode } from "react";

import { ScreenHeader } from "./screen-header";

/** The green hall shared by the agency screens, in the family page's style. */
export function HallScreen({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-stage">
      <main className="wealth-hall mx-auto min-h-dvh w-full max-w-[480px] pb-10 font-sans text-on-media">
        <ScreenHeader title={title} action={action} />
        <div className="mt-4 space-y-3 px-3">{children}</div>
      </main>
    </div>
  );
}

export function HallPanel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="frame-gold rounded-2xl p-[2px]">
      <div className="rounded-[14px] bg-hall-panel p-3.5">
        {title ? <h2 className="mb-2.5 text-[16px] font-bold text-gold">{title}</h2> : null}
        {children}
      </div>
    </section>
  );
}

export const hallInput = "h-11 w-full rounded-xl bg-hall-box px-3.5 text-base text-on-media outline-hidden ring-1 ring-gold/40 placeholder:text-on-media/55 focus:ring-gold";
