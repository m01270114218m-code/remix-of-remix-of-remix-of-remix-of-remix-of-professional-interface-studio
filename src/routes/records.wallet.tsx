import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CircleHelp } from "lucide-react";
import { toast } from "sonner";

import coin from "@/assets/coin.webp";
import { RecordsEmpty, RecordsScreen, TabMark, recordTabClass, recordTabsClass } from "@/components/rooms/records-screen";
import { useAuthUser } from "@/hooks/use-auth";
import { screenHead } from "@/lib/head";
import { fetchMyRecharges, keys } from "@/lib/rooms-data";
import { RECHARGE_STATUS_LABEL, asRechargeStatus, formatEgp, priceForCoins, type RechargeStatus } from "@/lib/wallet-catalog";

export const Route = createFileRoute("/records/wallet")({
  validateSearch: (search: Record<string, unknown>): { tab?: "diamond" } => (search["tab"] === "diamond" ? { tab: "diamond" } : {}),
  head: () => screenHead("سجلات المحفظة", "سجل شحن العملات الذهبية وسجل الماس في محفظتك."),
  component: WalletRecords,
});

function WalletRecords() {
  const { tab } = Route.useSearch();
  const diamond = tab === "diamond";

  return (
    <RecordsScreen
      title="سجلات العملات الذهبية للشحن"
      back="wallet"
      tinted
      action={
        <button type="button" onClick={() => toast("هنا تظهر عمليات شحن العملات وحركة الماس في حسابك")} aria-label="مساعدة" className="grid size-9 place-items-center">
          <CircleHelp className="size-6" />
        </button>
      }
    >
      <nav className={recordTabsClass} aria-label="أقسام السجل">
        <Link to="/records/wallet" search={{}} replace aria-current={diamond ? undefined : "page"} className={recordTabClass(!diamond)}>
          سجل الشحن
          {diamond ? null : <TabMark smile />}
        </Link>
        <Link to="/records/wallet" search={{ tab: "diamond" }} replace aria-current={diamond ? "page" : undefined} className={recordTabClass(diamond)}>
          سجلة الماس
          {diamond ? <TabMark smile /> : null}
        </Link>
      </nav>
      {/* Diamond movements are not stored yet, so that record is empty for every account. */}
      {diamond ? <RecordsEmpty text="لا يوجد السجل حاليا" /> : <Recharges />}
    </RecordsScreen>
  );
}

const statusClass: Record<RechargeStatus, string> = { pending: "text-ink-soft", approved: "text-teal", rejected: "text-destructive" };
const dateTime = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" });

function Recharges() {
  const { user, loading } = useAuthUser();
  const userId = user?.id ?? "";
  const list = useQuery({ queryKey: keys.myRecharges(userId), queryFn: () => fetchMyRecharges(userId), enabled: !!user });

  if (loading || (user && list.isPending)) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (list.isError) {
    return (
      <p role="alert" className="py-10 text-center text-sm text-destructive">
        تعذّر التحميل، أعد المحاولة لاحقًا.
      </p>
    );
  }
  const rows = list.data ?? [];
  if (rows.length === 0) return <RecordsEmpty text="لا يوجد السجل حاليا" />;

  return (
    <ul className="space-y-2 px-3.5 pt-3">
      {rows.map((r) => {
        const status = asRechargeStatus(r.status);
        const price = priceForCoins(r.coins);
        return (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-sun-border bg-sun-soft px-3.5 py-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-lg font-bold text-gold-deep">
                <img src={coin} alt="" className="size-5 object-contain" />
                {r.coins}
              </p>
              <p className="mt-0.5 truncate text-xs text-ink-soft">
                {dateTime.format(new Date(r.created_at))}
                {price === null ? "" : ` · ${formatEgp(price)}`}
              </p>
            </div>
            <span className={`text-sm font-bold ${statusClass[status]}`}>{RECHARGE_STATUS_LABEL[status]}</span>
          </li>
        );
      })}
    </ul>
  );
}
