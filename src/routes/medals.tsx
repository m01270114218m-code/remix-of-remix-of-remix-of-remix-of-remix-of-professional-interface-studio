import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, CircleHelp } from "lucide-react";
import { toast } from "sonner";

import m01 from "@/assets/3d/m01.webp";
import m02 from "@/assets/3d/m02.webp";
import m03 from "@/assets/3d/m03.webp";
import m04 from "@/assets/3d/m04.webp";
import m05 from "@/assets/3d/m05.webp";
import m06 from "@/assets/3d/m06.webp";
import m07 from "@/assets/3d/m07.webp";
import m08 from "@/assets/3d/m08.webp";
import m09 from "@/assets/3d/m09.webp";
import m10 from "@/assets/3d/m10.webp";
import m11 from "@/assets/3d/m11.webp";
import m12 from "@/assets/3d/m12.webp";
import m13 from "@/assets/3d/m13.webp";
import m14 from "@/assets/3d/m14.webp";
import m15 from "@/assets/3d/m15.webp";
import m16 from "@/assets/3d/m16.webp";
import { icon3d } from "@/components/rooms/icons3d";
import { useGoBack } from "@/hooks/use-back";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchUserBadges } from "@/lib/rooms-data";
import { screenHead } from "@/lib/head";

type Tab = "rank" | "mine";

export const Route = createFileRoute("/medals")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => {
    const tab = search["tab"];
    return tab === "rank" || tab === "mine" ? { tab } : {};
  },
  head: () => screenHead("الميدالية", "ميداليات الشرف والإنجاز."),
  component: Medals,
});

const tabs: { label: string; tab?: Tab }[] = [{ label: "الترتيب", tab: "rank" }, { label: "الميدالية" }, { label: "أنا", tab: "mine" }];

const honor = [
  { name: "PK MVP Warrior", art: m09 },
  { name: "أعلى 4-10 في PK MVP", art: m06 },
  { name: "الأول في PK MVP", art: m07 },
  { name: "PK Contribution Pioneer", art: m11 },
  { name: "PK Contribution Tycoon", art: m10 },
  { name: "Weekly PK Contribution", art: m08 },
  { name: "الثالث مساهمات PK الشهرية", art: m05 },
  { name: "الثاني في PK MVP", art: m12 },
  { name: "أفضل 2 مساهمة يومية في PK", art: m03 },
  { name: "PK MVP King", art: m13 },
  { name: "أعلى مساهمة يومية في PK", art: m14 },
  { name: "الثالث في PK MVP", art: m16 },
];

type Group = "شحن" | "الغرفة" | "النقابة" | "هدية" | "اجتماعي" | "لعبة" | "أخرى";
const groups: Group[] = ["شحن", "الغرفة", "النقابة", "هدية", "اجتماعي", "لعبة", "أخرى"];

const achievements: { name: string; art: string; group: Group; ribbon?: string }[] = [
  { name: "الشحن اليومي 20 دولارا", ribbon: "20$", art: m01, group: "شحن" },
  { name: "شحن يومي بقيمة 200 دولار", ribbon: "200$", art: m03, group: "شحن" },
  { name: "شحن يومي بقيمة 3000 دولار", ribbon: "3000$", art: m05, group: "شحن" },
  { name: "الشحن الأسبوعي 500 دولار", ribbon: "500$", art: m04, group: "شحن" },
  { name: "الشحن الأسبوعي 50 دولارا", ribbon: "50$", art: m02, group: "شحن" },
  { name: "شحن يومي بقيمة 5000 دولار", ribbon: "5000$", art: m06, group: "شحن" },
  { name: "نجم الغرفة", art: m14, group: "الغرفة" },
  { name: "قائد النقابة", art: m10, group: "النقابة" },
  { name: "سيد الهدايا", art: m15, group: "هدية" },
  { name: "صديق الجميع", art: m16, group: "اجتماعي" },
  { name: "بطل الألعاب", art: m07, group: "لعبة" },
  { name: "طائر النار", art: m08, group: "أخرى" },
];

// Medals are not awarded automatically yet, so no account holds one.
function Grid({ medals, wide = false }: { medals: { name: string; art: string; ribbon?: string }[]; wide?: boolean }) {
  return (
    <ul className={`grid gap-2.5 ${wide ? "grid-cols-2" : "grid-cols-3"}`}>
      {medals.map((m) => (
        <li key={m.name} className="flex min-w-0 flex-col items-center rounded-2xl bg-linear-to-b from-on-media/12 to-on-media/4 px-1 pb-2.5 pt-2.5 text-center ring-1 ring-on-media/15">
          <span className="relative block w-full max-w-36">
            <img src={m.art} alt="" loading="lazy" className="aspect-square w-full object-contain drop-shadow-lg" />
            {m.ribbon ? (
              <span dir="ltr" className="btn-gold absolute bottom-1 left-1/2 -translate-x-1/2 rounded-md px-2.5 text-sm font-bold">
                {m.ribbon}
              </span>
            ) : null}
          </span>
          <span className={`mt-1 w-full text-on-media/70 ${wide ? "text-[13px]" : "truncate text-xs"}`}>{m.name}</span>
        </li>
      ))}
    </ul>
  );
}

function Empty({ text, icon }: { text: string; icon: string }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3">
      <img src={icon} alt="" className="size-28 object-contain" />
      <p className="text-[15px] text-on-media/75">{text}</p>
    </div>
  );
}

function Medals() {
  const { tab } = Route.useSearch();
  const goBack = useGoBack();
  const [kind, setKind] = useState<"honor" | "achievement">("honor");
  const [group, setGroup] = useState<Group>("شحن");
  const { user, loading } = useAuthUser();
  const earned = useQuery({ queryKey: ["earned-account-medals", user?.id ?? ""], queryFn: () => fetchUserBadges(user!.id), enabled: !!user, staleTime: 60_000, refetchOnWindowFocus: true });
  const kindClass = (on: boolean) => `h-10 rounded-full text-base ${on ? "btn-gold font-bold" : "text-on-media/70"}`;

  return (
    <div className="min-h-dvh bg-stage">
      <main className="wealth-hall mx-auto min-h-dvh w-full max-w-[480px] pb-8 font-sans text-on-media">
        <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <Link to="/" search={{ tab: "me" }} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center">
            <ChevronRight className="size-7" strokeWidth={2.6} />
          </Link>
          <nav className="grid grid-cols-3 text-center" aria-label="أقسام الميداليات">
            {tabs.map((t) => (
              <Link
                key={t.label}
                to="/medals"
                search={t.tab ? { tab: t.tab } : {}}
                replace
                aria-current={t.tab === tab ? "page" : undefined}
                className={`relative justify-self-center pb-2 text-[17px] ${t.tab === tab ? "font-bold" : "text-on-media/60"}`}
              >
                {t.label}
                {t.tab === tab ? <span className="absolute bottom-0 left-1/2 h-1 w-5 -translate-x-1/2 rounded-full bg-on-media" aria-hidden="true" /> : null}
              </Link>
            ))}
          </nav>
          <button type="button" onClick={() => toast("الميداليات تُمنح عند توفر الهدايا والألعاب في الغرف")} aria-label="ما هي الميداليات؟" className="grid size-9 place-items-center">
            <CircleHelp className="size-6" />
          </button>
        </header>

        {tab === "rank" ? (
          <Empty text="لا يوجد ترتيب ميداليات بعد" icon={icon3d.trophy} />
        ) : tab === "mine" ? (
          <section className="px-3 pt-5">
            {loading || (user && earned.isPending) ? (
              <p className="py-10 text-center text-sm text-on-media/70">جارٍ تحميل الشارات والميداليات…</p>
            ) : !user ? (
              <Empty text="سجّل الدخول لعرض الشارات والميداليات الخاصة بحسابك." icon={icon3d.medal} />
            ) : earned.isError ? (
              <p role="alert" className="py-10 text-center text-sm text-red-200">تعذّر تحميل الشارات، حاول مرة أخرى.</p>
            ) : (earned.data ?? []).length === 0 ? (
              <Empty text="لم تُمنح لهذا الحساب شارات أو ميداليات بعد." icon={icon3d.medal} />
            ) : (
              <Grid medals={(earned.data ?? []).map((item) => ({ name: item.name, art: item.url ?? icon3d.medal }))} wide />
            )}
          </section>
        ) : (
          <>
            <div className="mx-4 mt-3 grid grid-cols-2 rounded-full bg-scrim/40 p-0.5 ring-1 ring-gold" role="group" aria-label="نوع الميداليات">
              <button type="button" aria-pressed={kind === "honor"} onClick={() => setKind("honor")} className={kindClass(kind === "honor")}>
                الشرف
              </button>
              <button type="button" aria-pressed={kind === "achievement"} onClick={() => setKind("achievement")} className={kindClass(kind === "achievement")}>
                الإنجاز
              </button>
            </div>
            {kind === "honor" ? (
              <section className="mx-2.5 mt-7 rounded-2xl border-2 border-gold px-2 pb-3" aria-label="Intra-room PK">
                <h2 dir="ltr" className="frame-gold mx-auto -mt-4 w-fit rounded-full p-[2px]">
                  <span className="panel-emerald block rounded-full px-8 py-1 text-lg font-bold text-gold-light">Intra-room PK</span>
                </h2>
                <div className="pt-3">
                  <Grid medals={honor} />
                </div>
              </section>
            ) : (
              <>
                <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-3" role="group" aria-label="تصفية الإنجازات">
                  {groups.map((g) => (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={g === group}
                      onClick={() => setGroup(g)}
                      className={`h-9 shrink-0 rounded-full px-4 text-sm ${g === group ? "bg-scrim font-bold text-on-media" : "bg-on-media/10 text-on-media/70"}`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <div className="mt-3 px-3">
                  <Grid medals={achievements.filter((a) => a.group === group)} wide />
                </div>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
