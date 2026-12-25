import type { ReactNode } from "react";
import { Coins } from "lucide-react";
export function SubHeader({ title, right }: { title: string; right?: ReactNode }) {
  return <header className="sticky top-0 z-20 mb-3 flex min-h-14 items-center justify-between border-b border-border bg-background/95 px-4 py-2 backdrop-blur"><h1 className="text-base font-black text-foreground">{title}</h1>{right}</header>;
}
export function Coin({ n, className = "" }: { n: number | string | null | undefined; className?: string }) {
  return <span className={"inline-flex items-center gap-1 font-bold " + className} dir="ltr"><Coins className="size-3.5 shrink-0 text-amber-500" />{new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(Number(n ?? 0))}</span>;
}