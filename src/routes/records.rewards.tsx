import { createFileRoute, Link } from "@tanstack/react-router";

import { RecordsEmpty, RecordsScreen, TabMark, recordTabClass, recordTabsClass } from "@/components/rooms/records-screen";
import { screenHead } from "@/lib/head";

export const Route = createFileRoute("/records/rewards")({
  validateSearch: (search: Record<string, unknown>): { tab?: "rewards" } => (search["tab"] === "rewards" ? { tab: "rewards" } : {}),
  head: () => screenHead("سجل المكافأة والأدوات", "الأدوات التي حصلت عليها وسجل مكافآتك."),
  component: RewardRecords,
});

function RewardRecords() {
  const { tab } = Route.useSearch();
  const rewards = tab === "rewards";

  return (
    <RecordsScreen title="سجل المكافاة &أدوات">
      <nav className={recordTabsClass} aria-label="أقسام السجل">
        <Link to="/records/rewards" search={{}} replace aria-current={rewards ? undefined : "page"} className={recordTabClass(!rewards)}>
          أدوات
          {rewards ? null : <TabMark />}
        </Link>
        <Link to="/records/rewards" search={{ tab: "rewards" }} replace aria-current={rewards ? "page" : undefined} className={recordTabClass(rewards)}>
          سجل المكافأة
          {rewards ? <TabMark /> : null}
        </Link>
      </nav>
      {/* Tools and rewards are not stored yet, so every account has an empty record. */}
      <RecordsEmpty text={rewards ? "لا يوجد سجل مكافأة" : "لا توجد دعائم"} />
    </RecordsScreen>
  );
}
