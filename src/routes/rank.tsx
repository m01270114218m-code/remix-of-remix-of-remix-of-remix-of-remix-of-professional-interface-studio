import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Clover, Crown, Gift, Sparkles, type LucideIcon } from "lucide-react";
import { useGoBack } from "@/hooks/use-back";

import { screenHead } from "@/lib/head";
import { UserDisplayName } from "@/components/rooms/bits";
import { RANK_LIMIT, fetchRankBoard, type RankEntry } from "@/lib/rooms-data";

type RankType = "charisma" | "gifts" | "luck";

export const Route = createFileRoute("/rank")({
  validateSearch: (search: Record<string, unknown>): { type?: "gifts" | "luck" } => {
    const type = search["type"];
    return type === "gifts" || type === "luck" ? { type } : {};
  },
  head: () => screenHead("ترتيب الأوائل", "قائمة أفضل 100 في الكاريزما، إرسال الهدايا والحظ."),
  component: Rank,
});

const boards: Record<RankType, { label: string; icon: LucideIcon; empty: string }> = {
  charisma: { label: "الكاريزما", icon: Sparkles, empty: "لا يوجد ترتيب بعد" },
  gifts: { label: "ارسال الهدايا", icon: Gift, empty: "لا توجد هدايا مرسلة مسجلة بعد" },
  luck: { label: "الحظ", icon: Clover, empty: "لا توجد أرباح حظ مسجلة بعد" },
};
const order: RankType[] = ["charisma", "gifts", "luck"];

type Entry = RankEntry;

const compactScore = (value: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
const initials = (name: string) => name.trim().slice(0, 1) || "؟";

const podiumStyle = [
  { frame: "frame-gold", size: "size-[5.25rem]", lift: "", crown: "text-gold" },
  { frame: "frame-purple", size: "size-[4.25rem]", lift: "mt-6", crown: "text-on-media/80" },
  { frame: "frame-green", size: "size-[4.25rem]", lift: "mt-6", crown: "text-gold-deep" },
] as const;

function Podium({ entry, place, icon: Icon }: { entry: Entry | undefined; place: 0 | 1 | 2; icon: LucideIcon }) {
  const style = podiumStyle[place];
  const body = (
    <>
      <Crown className={`size-6 ${style.crown}`} fill="currentColor" />
      <span className={`relative ${style.frame} ${style.size} rounded-full p-[3px] shadow-lg`}>
        {entry?.avatar ? <img src={entry.avatar} alt="" referrerPolicy="no-referrer" className="size-full rounded-full object-cover" /> : <span className="grid size-full place-items-center rounded-full bg-teal-deep text-xl font-bold text-on-media">{entry ? initials(entry.name) : "—"}</span>}
        <span className="btn-gold absolute -bottom-2 left-1/2 grid size-6 -translate-x-1/2 place-items-center rounded-full text-xs">{place + 1}</span>
      </span>
      <UserDisplayName name={entry?.name ?? "—"} className="mt-3 w-full text-[13px]" />
      <span className="flex items-center gap-1 text-[13px] font-bold text-gold">
        <Icon className="size-3.5" />
        {compactScore(entry?.score ?? 0)}
      </span>
    </>
  );
  const className = `flex min-w-0 flex-1 flex-col items-center ${style.lift}`;
  return entry ? (
    <Link to="/profile/$userId" params={{ userId: entry.id }} className={className} aria-label={`المركز ${place + 1}: ${entry.name}`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function Rank() {
  const goBack = useGoBack();
  const { type } = Route.useSearch();
  const current: RankType = type ?? "charisma";
  const board = boards[current];
  const ranking = useQuery({ queryKey: ["ranking", current], queryFn: () => fetchRankBoard(current), enabled: true, refetchInterval: 30_000, staleTime: 0 });
  const list = ranking.data ?? [];
  const rest = list.slice(3);

  return (
    <div className="min-h-dvh bg-stage">
      <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-mint pb-[calc(env(safe-area-inset-bottom)+2rem)] font-sans text-ink">
        <div className="panel-pattern rounded-b-[2rem] pb-6 text-on-media shadow-[var(--shadow-card)]">
          <header className="grid grid-cols-[1fr_auto_1fr] items-center px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
            <Link to="/" search={{}} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center justify-self-start">
              <ChevronRight className="size-7" strokeWidth={2.6} />
            </Link>
            <h1 className="text-gold-shine font-title text-2xl">أفضل {RANK_LIMIT}</h1>
            <span />
          </header>

          <nav className="mx-3 mt-3 grid grid-cols-3 gap-1 rounded-full bg-teal-deep p-1 ring-1 ring-gold/50" aria-label="أنواع الترتيب">
            {order.map((key) => {
              const active = key === current;
              return (
                <Link
                  key={key}
                  to="/rank"
                  search={key === "charisma" ? {} : { type: key }}
                  replace
                  aria-current={active ? "page" : undefined}
                  className={`grid h-9 place-items-center truncate rounded-full px-1 text-sm ${active ? "btn-gold" : "text-on-media/85"}`}
                >
                  {boards[key].label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 flex items-start gap-2 px-4" dir="ltr">
            <Podium entry={list[1]} place={1} icon={board.icon} />
            <Podium entry={list[0]} place={0} icon={board.icon} />
            <Podium entry={list[2]} place={2} icon={board.icon} />
          </div>
        </div>

        <div className="px-3 pt-3">
          {ranking.isPending ? (
            <p className="py-8 text-center text-sm text-ink-soft">جارٍ التحميل…</p>
          ) : ranking.isError ? (
            <p role="alert" className="py-8 text-center text-sm text-destructive">
              تعذّر تحميل الترتيب، أعد المحاولة لاحقًا.
            </p>
          ) : list.length === 0 ? (
            <p className="rounded-2xl bg-chip/60 px-4 py-8 text-center text-[15px] text-ink-soft ring-1 ring-chip-border/50">{board.empty}</p>
          ) : (
            <>
              {<p className="pb-2 text-center text-[13px] text-ink-soft">{current === "charisma" ? "الكاريزما = نقاط الهدايا المستلمة هذا الأسبوع" : current === "gifts" ? "ترتيب حسب قيمة الهدايا المرسلة هذا الأسبوع" : "ترتيب حسب أرباح الحظ من الهدايا والألعاب هذا الأسبوع"} · يتجدد كل يوم اثنين</p>}
              <ol start={4} className="divide-y divide-chip-border/40 rounded-2xl bg-surface shadow-sm">
                {rest.map((e, i) => (
                  <li key={e.id}>
                    <Link to="/profile/$userId" params={{ userId: e.id }} className="grid grid-cols-[2rem_auto_minmax(0,1fr)_auto] items-center gap-2.5 px-3 py-2.5">
                      <span className="text-center text-base font-bold text-gold-deep">{i + 4}</span>
                      {e.avatar ? <img src={e.avatar} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-11 rounded-full object-cover ring-2 ring-gold" /> : <span className="grid size-11 place-items-center rounded-full bg-teal-deep font-bold text-on-media ring-2 ring-gold">{initials(e.name)}</span>}
                      <span className="min-w-0">
                        <UserDisplayName name={e.name} className="text-start text-[15px]" />
                        <span className="block text-xs text-ink-soft" dir="ltr" style={{ textAlign: "right" }}>
                          ID:{e.publicId}
                        </span>
                      </span>
                      <span className="flex items-center gap-1 text-[15px] font-bold text-gold-deep">
                        <board.icon className="size-4" />
                        {e.score}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
