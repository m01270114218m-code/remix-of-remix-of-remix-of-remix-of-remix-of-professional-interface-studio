import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, CircleHelp } from "lucide-react";
import { toast } from "sonner";

import { icon3d } from "@/components/rooms/icons3d";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchMyAgency, keys } from "@/lib/rooms-data";

import diamond from "@/assets/diamond.webp";
import { RecordsScreen } from "@/components/rooms/records-screen";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { screenHead } from "@/lib/head";
import { periodRange } from "@/lib/wallet-catalog";

export const Route = createFileRoute("/records/host")({
  head: () => screenHead("بيانات المضيف", "دخل المضيف الإجمالي من الماس خلال الفترة التي تختارها."),
  component: HostData,
});

const PERIODS = [
  { days: 7, label: "آخر 7 أيام" },
  { days: 30, label: "آخر 30 يومًا" },
] as const;

// Host income is not stored yet, so every account earns zero in any period.
const HOST_INCOME = 0;

function HostData() {
  const [days, setDays] = useState<number>(7);
  // Today's date depends on the visitor's clock, so it is read after the page loads.
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => setToday(new Date()), []);
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const mine = useQuery({ queryKey: keys.myAgency(userId), queryFn: () => fetchMyAgency(userId), enabled: !!user });

  return (
    <RecordsScreen title="بيانات المضيف">
      <div className="mt-3 bg-linear-to-b from-teal/60 to-surface px-3.5 pb-3 pt-4">
        <div className="frame-gold rounded-3xl p-[3px] shadow-[var(--shadow-card)]">
          <div className="panel-emerald grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[21px] px-4 py-9 text-on-media">
            <p className="flex min-w-0 items-center gap-2 text-[15px] font-bold">
              <img src={icon3d.agency} alt="" className="size-10 shrink-0 object-contain" />
              <span className="truncate">{mine.data ? mine.data.agency.name : "لا اضافة في الوكالة حاليا"}</span>
            </p>
            {mine.data ? (
              <Link to="/agency" className="rounded-full bg-sun px-4 py-1.5 text-sm">
                دخول الوكالة
              </Link>
            ) : (
              <Link to="/agency/join" className="rounded-full bg-sun px-4 py-1.5 text-sm">
                ذهاب للانضمام
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-2 px-3.5">
        <DropdownMenu dir="rtl">
          <DropdownMenuTrigger className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-page px-3.5 py-2.5 text-start text-[15px]">
            <span>اختيار الفترة الزمنية:</span>
            <span className="flex items-center gap-1.5 text-ink-soft">
              <span dir="ltr">{today ? periodRange(today, days) : "…"}</span>
              <ChevronLeft className="size-4" />
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {PERIODS.map((p) => (
              <DropdownMenuItem key={p.days} onSelect={() => setDays(p.days)} className={p.days === days ? "font-bold" : ""}>
                {p.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <section className="relative rounded-xl bg-page px-4 pb-8 pt-9 text-center" aria-label="دخل المضيف">
          <button
            type="button"
            onClick={() => toast("مجموع الماس الذي حصلت عليه كمضيف خلال الفترة المختارة")}
            aria-label="ما هو دخل المضيف؟"
            className="absolute start-3 top-3 text-badge-red"
          >
            <CircleHelp className="size-6" />
          </button>
          <p className="flex items-center justify-center gap-1.5 text-2xl font-bold">
            <img src={diamond} alt="" className="size-6 object-contain" />
            {HOST_INCOME}
          </p>
          <p className="mt-1 text-xl">دخل المضيف الاجمالي</p>
        </section>
      </div>
    </RecordsScreen>
  );
}
