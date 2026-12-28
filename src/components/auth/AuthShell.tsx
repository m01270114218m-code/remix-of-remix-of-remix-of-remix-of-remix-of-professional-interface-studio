import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const STARS = [
  { top: "6%", right: "12%", size: 3, delay: "0s" },
  { top: "11%", right: "78%", size: 2, delay: "0.8s" },
  { top: "19%", right: "90%", size: 3, delay: "1.6s" },
  { top: "24%", right: "6%", size: 2, delay: "2.1s" },
  { top: "38%", right: "94%", size: 2, delay: "0.4s" },
  { top: "47%", right: "4%", size: 3, delay: "1.2s" },
  { top: "63%", right: "88%", size: 2, delay: "2.6s" },
  { top: "72%", right: "9%", size: 2, delay: "1.9s" },
  { top: "86%", right: "70%", size: 3, delay: "0.6s" },
  { top: "92%", right: "22%", size: 2, delay: "2.9s" },
];

/** Living night-sky backdrop shared by every sign-in screen; always exactly one screen tall. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-theme relative flex h-dvh justify-center overflow-hidden bg-night">
      <div aria-hidden="true" className="animate-hue pointer-events-none absolute inset-0">
        <div className="animate-aurora absolute -top-[18%] -right-[30%] size-[85vmax] rounded-full bg-accent/45 blur-3xl" />
        <div
          className="animate-aurora absolute top-[35%] -left-[45%] size-[70vmax] rounded-full bg-chart-3/30 blur-3xl"
          style={{ animationDelay: "-6s", animationDuration: "21s" }}
        />
        <div
          className="animate-aurora absolute -bottom-[30%] right-[5%] size-[60vmax] rounded-full bg-chart-4/20 blur-3xl"
          style={{ animationDelay: "-11s", animationDuration: "18s" }}
        />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {STARS.map((s) => (
          <span
            key={`${s.top}-${s.right}`}
            className="animate-twinkle absolute rounded-full bg-gold-light"
            style={{
              top: s.top,
              right: s.right,
              width: s.size,
              height: s.size,
              animationDelay: s.delay,
            }}
          />
        ))}
        <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/70 to-transparent" />
      </div>
      <div className="relative flex h-full w-full max-w-md flex-col overflow-x-hidden overflow-y-auto px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] short:px-5 short:pt-3 short:pb-3">
        {children}
      </div>
    </main>
  );
}

/** Size it by height (e.g. h-[34dvh]) so the screen never outgrows the phone. */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <div className={cn("relative mx-auto aspect-square shrink-0", className)}>
      <div
        aria-hidden="true"
        className="animate-halo absolute inset-[8%] rounded-full bg-accent/60 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-spin-slow absolute inset-[6%] rounded-full opacity-60 blur-md"
        style={{
          backgroundImage:
            "conic-gradient(from 0deg, transparent 0 55%, var(--primary) 75%, var(--gold-light) 82%, transparent 95%)",
          maskImage: "radial-gradient(closest-side, transparent 86%, black 90%)",
        }}
      />
      <img
        src="/yaman-live-logo.webp"
        alt="شعار Yaman Live"
        width={900}
        height={900}
        fetchPriority="high"
        className="animate-float relative size-full object-contain drop-shadow-2xl"
      />
    </div>
  );
}

/** The app name in gold, letters arriving one by one, with light sweeping across. */
export function BrandName({ className }: { className?: string }) {
  return (
    <span dir="ltr" aria-label="Yaman Live" className={cn("inline-block font-display", className)}>
      {"Yaman Live".split("").map((char, i) => (
        <span
          // eslint-disable-next-line react/no-array-index-key
          key={i}
          aria-hidden="true"
          className="animate-rise inline-block"
          style={{ animationDelay: `${150 + i * 55}ms` }}
        >
          <span
            className="text-shimmer inline-block"
            style={{ animationDelay: `${-i * 0.12}s` }}
          >
            {char === " " ? "\u00A0" : char}
          </span>
        </span>
      ))}
    </span>
  );
}

/** Small voice-wave bars that keep moving. */
export function VoiceWave({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("inline-flex h-4 items-end gap-1", className)}>
      {[0, 0.35, 0.15, 0.55, 0.25, 0.7, 0.1, 0.45, 0.3, 0.6, 0.2].map((delay) => (
        <span
          key={delay}
          className="animate-eq bg-gold h-full w-0.5 rounded-full"
          style={{ animationDelay: `-${delay}s` }}
        />
      ))}
    </span>
  );
}

export function TermsNote() {
  return (
    <p className="text-center text-xs leading-6 text-muted-foreground short:text-[0.6875rem] short:leading-5">
      بتسجيل الدخول أنت توافق على <span className="font-bold text-primary">اتفاقية المستخدم</span>{" "}
      و<span className="font-bold text-primary">سياسة الخصوصية</span> في Yaman Live
    </p>
  );
}

export function GoogleLogo() {
  return (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}
