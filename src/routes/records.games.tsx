import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { RecordsEmpty, RecordsScreen, TabMark, recordTabClass, recordTabsClass } from "@/components/rooms/records-screen";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchMyGameRecords } from "@/lib/rooms-data";
import { screenHead } from "@/lib/head";

export const Route = createFileRoute("/records/games")({
  validateSearch: (search: Record<string, unknown>): { tab?: "games" } => (search["tab"] === "games" ? { tab: "games" } : {}),
  head: () => screenHead("سجلات التحدي والألعاب", "سجل تحديات PK والألعاب التفاعلية في آخر 30 يومًا."),
  component: GameRecords,
});

function GameRecords() {
  const { tab } = Route.useSearch();
  const games = tab === "games";

  return (
    <RecordsScreen title="سجلات التحدي & الألعاب">
      <nav className={recordTabsClass} aria-label="أقسام السجل">
        <Link to="/records/games" search={{}} replace aria-current={games ? undefined : "page"} className={recordTabClass(!games)}>
          PK
          {games ? null : <TabMark />}
        </Link>
        <Link to="/records/games" search={{ tab: "games" }} replace aria-current={games ? "page" : undefined} className={recordTabClass(games)}>
          الألعاب التفاعلية
          {games ? <TabMark /> : null}
        </Link>
      </nav>
      {games ? <InteractiveGameHistory /> : <PkHistory />}
    </RecordsScreen>
  );
}

function PkHistory() {
  return (
    <div className="px-3.5 pt-4">
      <RecordsEmpty text="لا توجد سجلات تحديات PK مرتبطة بالحساب حتى الآن." />
      <p className="px-3 text-center text-xs leading-5 text-ink-soft">قاعدة البيانات الحالية لا تحتوي على جدول لتسجيل جولات PK؛ لم أضع سجلات تجريبية أو نتائج غير حقيقية.</p>
    </div>
  );
}

const dateTime = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" });
const amountText = (value: unknown) => Number(value ?? 0).toLocaleString("en-US");

function InteractiveGameHistory() {
  const { user, loading } = useAuthUser();
  const userId = user?.id ?? "";
  const history = useQuery({
    queryKey: ["account-game-records", userId],
    queryFn: () => fetchMyGameRecords(userId),
    enabled: !!user,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  if (loading || (user && history.isPending)) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ تحميل سجلات الألعاب…</p>;
  if (!user) return <RecordsEmpty text="سجّل الدخول لعرض سجلات ألعاب حسابك." />;
  if (history.isError) return <p role="alert" className="py-10 text-center text-sm text-destructive">تعذّر تحميل سجلات الألعاب، حاول مرة أخرى.</p>;

  const data = history.data ?? { roulette: [], farm: [] };
  const entries = [
    ...data.roulette.map((row: any) => ({
      id: row.id,
      game: "روليت 77",
      createdAt: row.created_at,
      detail: `الجولة ${row.round?.round_no ?? "—"} · الاختيار ${row.selection ?? "—"}`,
      stake: row.amount,
      payout: row.payout,
      result: row.round?.outcome ?? row.status ?? "—",
    })),
    ...data.farm.map((row: any) => ({
      id: row.id,
      game: "عجلة المزرعة",
      createdAt: row.created_at,
      detail: `النتيجة ${row.outcome ?? "—"}`,
      stake: row.staked,
      payout: row.payout,
      result: row.outcome ?? "—",
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  if (!entries.length) return <RecordsEmpty text="لا توجد جولات ألعاب مسجلة لهذا الحساب بعد." />;

  return (
    <ul className="space-y-2 px-3.5 pt-4">
      {entries.map((entry) => {
        const won = Number(entry.payout ?? 0) > 0;
        return (
          <li key={entry.id} className="rounded-xl border border-chip-border bg-surface px-3.5 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-ink">{entry.game}</p>
                <p className="mt-0.5 text-xs text-ink-soft">{entry.detail}</p>
                <p className="mt-1 text-[11px] text-ink-soft">{dateTime.format(new Date(entry.createdAt))}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${won ? "bg-teal/10 text-teal" : "bg-chip text-ink-soft"}`}>{won ? "مكسب" : "انتهت الجولة"}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
              <span className="text-ink-soft">الرهان: <b className="text-ink" dir="ltr">{amountText(entry.stake)}</b></span>
              <span className="text-ink-soft">العائد: <b className={won ? "text-teal" : "text-ink"} dir="ltr">{amountText(entry.payout)}</b></span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
