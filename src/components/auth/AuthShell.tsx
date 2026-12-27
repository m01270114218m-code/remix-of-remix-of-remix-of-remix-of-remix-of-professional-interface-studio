import type { ReactNode } from "react";

const STARS = [
  ["6%", "12%", 3], ["11%", "78%", 2], ["19%", "90%", 3], ["24%", "6%", 2],
  ["38%", "94%", 2], ["47%", "4%", 3], ["63%", "88%", 2], ["72%", "9%", 2],
  ["86%", "70%", 3], ["92%", "22%", 2],
];

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="relative flex min-h-dvh justify-center overflow-hidden bg-[#080817] text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-[30%] -top-[18%] size-[85vmax] rounded-full bg-violet-700/35 blur-3xl animate-pulse" />
        <div className="absolute -left-[45%] top-[35%] size-[70vmax] rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="absolute -bottom-[30%] right-[5%] size-[60vmax] rounded-full bg-amber-500/15 blur-3xl" />
        {STARS.map(([top, right, size]) => <span key={top} className="absolute rounded-full bg-amber-100/90 shadow-[0_0_9px_rgba(255,224,150,.8)] animate-pulse" style={{ top, right, width: size, height: size }} />)}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />
      </div>
      <div className="relative flex min-h-dvh w-full max-w-md flex-col overflow-x-hidden overflow-y-auto px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {children}
      </div>
    </main>
  );
}

export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <div className={"relative mx-auto aspect-square shrink-0 " + className}>
      <span aria-hidden className="absolute inset-[8%] rounded-full bg-amber-300/35 blur-3xl animate-pulse" />
      <span aria-hidden className="absolute inset-[5%] rounded-full border-[3px] border-transparent bg-[conic-gradient(from_0deg,transparent,#8b5cf6,#f6d78c,transparent)] [mask:radial-gradient(farthest-side,transparent_calc(100%-4px),#000_calc(100%-3px))] animate-spin" />
      <img src="/yaman-live-logo.webp" alt="شعار الوحدة العربية" width={900} height={900} fetchPriority="high" className="relative size-full object-contain drop-shadow-2xl" />
    </div>
  );
}

export function BrandName({ className = "" }: { className?: string }) {
  return <span className={"inline-block bg-gradient-to-r from-[#9b6b24] via-[#fff0ad] to-[#d4a64e] bg-clip-text font-black text-transparent drop-shadow-[0_2px_10px_rgba(239,190,85,.25)] " + className}>الوحدة العربية</span>;
}

export function VoiceWave({ className = "" }: { className?: string }) {
  return <span aria-hidden className={"inline-flex h-4 items-end gap-1 " + className}>{[.2,.5,.3,.7,.4,.9,.25,.65,.35,.8,.2].map((v,i)=><span key={i} className="w-1 rounded-full bg-gradient-to-t from-violet-400 to-amber-200 animate-pulse" style={{height:(30+v*70)+"%",animationDelay:(i*75)+"ms"}} />)}</span>;
}

export function TermsNote() {
  return <p className="text-center text-xs leading-6 text-white/50">بتسجيل الدخول أنت توافق على <span className="font-bold text-amber-200">اتفاقية المستخدم</span> و<span className="font-bold text-amber-200">سياسة الخصوصية</span></p>;
}
