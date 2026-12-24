import { createFileRoute, Link } from "@tanstack/react-router";

import { RecordsScreen, TabMark, recordTabClass, recordTabsClass } from "@/components/rooms/records-screen";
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
      <div className="px-3.5 pt-4">
        <p className="rounded-2xl bg-teal/15 px-4 py-3.5 text-[15px] text-teal">يتم عرض بيانات آخر 30 يوما فقط.</p>
        {/* Challenges and games are not built yet, so every account has an empty record. */}
        <p className="pt-9 text-center text-[15px] text-ink">لا يوجد تمرير</p>
      </div>
    </RecordsScreen>
  );
}
