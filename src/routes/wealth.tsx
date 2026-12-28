import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Ellipsis } from "lucide-react";

import mask from "@/assets/mask.webp";
import { WealthEmblem } from "@/components/rooms/wealth-emblem";
import { useGoBack } from "@/hooks/use-back";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchProfile } from "@/lib/rooms-data";

import { screenHead } from "@/lib/head";
import { WEALTH_MAX_LEVEL, WEALTH_PRIVILEGES, WEALTH_ROWS, WEALTH_TIERS, wealthLevel, wealthToNext } from "@/lib/wealth-catalog";

export const Route = createFileRoute("/wealth")({
  head: () => screenHead("مستوى الثروة", "مستوى ثروتك، امتيازات كل مستوى وجدول المستويات المئة."),
  component: Wealth,
});


const card = "frame-gold aspect-[2/3] rounded-md p-[2px] shadow-lg";
const cardBody = "panel-pattern flex size-full flex-col items-center justify-center gap-3 rounded-[4px] px-1 text-center";

function Wealth() {
  const goBack = useGoBack();
  const { user } = useAuthUser();
  const profile = useQuery({ queryKey: ["profile", user?.id ?? ""], queryFn: () => fetchProfile(user!.id), enabled: !!user?.id, staleTime: 0, refetchInterval: user?.id ? 30_000 : false, refetchOnWindowFocus: true });
  const WEALTH = Math.max(0, Number(profile.data?.gift_value ?? 0));
  const level = wealthLevel(WEALTH);
  const missing = wealthToNext(WEALTH);
  const first = WEALTH_ROWS[level]?.total ?? 1;
  const base = level > 0 ? (WEALTH_ROWS[level - 1]?.total ?? 0) : 0;
  const progress = missing === null ? 100 : Math.round(((WEALTH - base) / (first - base)) * 100);

  return (
    <div className="min-h-dvh bg-stage">
      <main className="wealth-hall mx-auto min-h-dvh w-full max-w-[480px] pb-10 font-sans text-on-media">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <Link to="/" search={{ tab: "me" }} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center justify-self-start">
            <ChevronRight className="size-7" strokeWidth={2.6} />
          </Link>
          <h1 className="text-[17px] font-bold">مستوى الثروة</h1>
          <span />
        </header>

        <section className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 pt-8" aria-label="المستوى الحالي">
          <div className="min-w-0">
            <p className="text-5xl font-light text-gold" dir="ltr" style={{ textAlign: "right" }}>
              Lv.{level}
            </p>
            <p className="mt-2 text-sm text-on-media/60">المستوى الحالي</p>
            <p className="mt-2 text-sm text-gold-light">قيمة الثروة: {WEALTH.toLocaleString("en-US")}</p>
            <div
              role="progressbar"
              aria-label="قيمة الثروة"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-on-media/15"
            >
              <div className="frame-gold h-full min-w-2 rounded-full" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-xs text-on-media/60">{profile.isPending ? "جارٍ تحميل قيمة الثروة…" : missing === null ? "وصلت إلى أعلى مستوى" : `${missing} لا يزال بحاجة إلى الترقية`}</p>
          </div>
          <span className="relative grid w-36 place-items-center pb-6">
            <span className="wealth-pedestal absolute inset-x-0 bottom-0 h-12" aria-hidden="true" />
            <WealthEmblem level={level} className="relative size-32 drop-shadow-xl" />
          </span>
        </section>

        <h2 className="px-4 pt-10 text-base font-bold text-gold-light">امتياز المستوى</h2>
        <ul className="grid grid-cols-3 gap-3 px-4 pt-3">
          {WEALTH_PRIVILEGES.map((p) => (
            <li key={p.label} className={card}>
              <div className={cardBody}>
                <span className="grid h-7 place-items-center">
                  {p.level === 1 ? (
                    <span className="flex h-6 items-center gap-1.5 rounded-full bg-on-media/30 pe-0.5 ps-2.5 text-xs font-bold">
                      {level}
                      <WealthEmblem level={level} className="size-5" />
                    </span>
                  ) : p.level === 10 ? (
                    <span className="flex h-6 max-w-full items-center gap-1 rounded-full bg-linear-to-l from-on-media/35 to-transparent pe-2 ps-0.5 text-[10px]">
                      <img src={mask} alt="" className="size-5 rounded-full object-cover" />
                      <span className="truncate">دخل الغرفة</span>
                    </span>
                  ) : (
                    <span className="flex h-6 items-center gap-1 rounded-full bg-tile-red px-2 text-xs font-bold" dir="ltr">
                      <span className="rounded-full bg-gold px-1 text-[9px] text-gold-brown">ID</span>
                      9999999
                    </span>
                  )}
                </span>
                <span className="text-[15px] font-bold text-gold-light">{p.label}</span>
                <span className="text-[11px] text-on-media/50" dir="ltr">
                  Lv.{p.level} <span dir="rtl">{level >= p.level ? "مفتوح" : "فتح"}</span>
                </span>
              </div>
            </li>
          ))}
          <li className={card}>
            <div className={cardBody}>
              <Ellipsis className="size-8 text-on-media/80" />
              <span className="text-[15px] font-bold text-gold-light">نتطلع إليه</span>
            </div>
          </li>
        </ul>

        <h2 className="px-4 pt-8 text-base font-bold text-gold-light">وصف المستوى</h2>
        <ol className="space-y-1.5 px-4 pt-3 text-[13px] leading-6 text-on-media/85">
          <li>1. المستويات: هناك {WEALTH_MAX_LEVEL} مستوى للثروة في المجموع.</li>
          <li>
            2. كيفية الترقية: من خلال إرسال هدايا العملات المعدنية (باستثناء حقائب الظهر)، وشراء الدعائم في المركز التجاري، يمكنك تجميع قيمة الثروة لزيادة مستوى
            ثروتك وفتح امتيازات المستوى المقابل.
          </li>
        </ol>

        <h2 className="px-4 pt-8 text-base font-bold text-gold-light">رموز المستويات</h2>
        <ul className="grid grid-cols-4 gap-x-2 gap-y-4 px-4 pt-3">
          {WEALTH_TIERS.map((tier, i) => {
            const next = WEALTH_TIERS[i + 1];
            const last = next ? next.from - 1 : WEALTH_MAX_LEVEL;
            return (
              <li key={tier.from} className={`flex flex-col items-center gap-1 text-center ${level >= tier.from ? "" : "opacity-70"}`}>
                <WealthEmblem level={tier.from} className="size-14 drop-shadow" />
                <span className="text-xs text-gold-light">{tier.name}</span>
                <span className="text-[11px] text-on-media/60" dir="ltr">
                  {tier.from === last ? `Lv.${tier.from}` : `Lv.${tier.from}-${last}`}
                </span>
              </li>
            );
          })}
        </ul>

        <table className="mt-6 w-full text-center text-sm tabular-nums">
          <thead className="sr-only">
            <tr>
              <th scope="col">المستوى</th>
              <th scope="col">قيمة الثروة المطلوبة</th>
              <th scope="col">الفرق إلى المستوى التالي</th>
            </tr>
          </thead>
          <tbody>
            {WEALTH_ROWS.map((row) => (
              <tr key={row.level} className="odd:bg-on-media/5">
                <th scope="row" className="py-2.5 font-normal">
                  <span className="flex items-center justify-center gap-1.5" dir="ltr">
                    <WealthEmblem level={row.level} className="size-6" />
                    Lv.{row.level}
                  </span>
                </th>
                <td>{row.total}</td>
                <td>{row.step ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>
    </div>
  );
}
