import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import coin from "@/assets/coin.webp";
import diamond from "@/assets/diamond.webp";
import { RecordsEmpty, RecordsScreen, TabMark, recordTabClass, recordTabsClass } from "@/components/rooms/records-screen";
import { useAuthUser } from "@/hooks/use-auth";
import { useRechargeRealtime, useWalletTransactionsRealtime } from "@/hooks/use-wallet";
import { screenHead } from "@/lib/head";
import { fetchMyRecharges, fetchWalletTransactions, keys } from "@/lib/rooms-data";
import { RECHARGE_STATUS_LABEL, asRechargeStatus, type RechargeStatus } from "@/lib/wallet-catalog";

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
      title={diamond ? "سجل الماس" : "سجل شحن العملات الذهبية"}
      back="wallet"
      tinted
    >
      <nav className={recordTabsClass} aria-label="أقسام السجل">
        <Link to="/records/wallet" search={{}} replace aria-current={diamond ? undefined : "page"} className={recordTabClass(!diamond)}>
          سجل الشحن
          {diamond ? null : <TabMark smile />}
        </Link>
        <Link to="/records/wallet" search={{ tab: "diamond" }} replace aria-current={diamond ? "page" : undefined} className={recordTabClass(diamond)}>
          سجل الماس
          {diamond ? <TabMark smile /> : null}
        </Link>
      </nav>
      {diamond ? <DiamondMovements /> : <Recharges />}
    </RecordsScreen>
  );
}

const statusClass: Record<RechargeStatus, string> = { pending: "text-ink-soft", approved: "text-teal", rejected: "text-destructive" };
const dateTime = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" });

function rechargePrice(request: { price?: string | null; price_usd?: number | null; price_local?: number | null; currency_code?: string | null }) {
  if (request.price_local != null && request.currency_code) {
    return new Intl.NumberFormat("ar-EG", { style: "currency", currency: request.currency_code }).format(Number(request.price_local));
  }
  if (request.price_usd != null) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(request.price_usd));
  }
  return request.price ?? "";
}

function DiamondMovements() {
  const { user, loading } = useAuthUser();
  const userId = user?.id ?? "";
  useWalletTransactionsRealtime(userId, "diamonds");
  const list = useQuery({
    queryKey: keys.walletTransactions(userId, "diamonds"),
    queryFn: () => fetchWalletTransactions(userId, "diamonds"),
    enabled: !!user,
  });

  if (loading || (user && list.isPending)) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (list.isError) return <p role="alert" className="py-10 text-center text-sm text-destructive">تعذّر تحميل سجل الماس.</p>;
  const rows = list.data ?? [];
  if (!rows.length) return <RecordsEmpty text="لا يوجد سجل للماس حتى الآن" />;

  return (
    <ul className="space-y-2 px-3.5 pt-3">
      {rows.map((row) => {
        const amount = Number(row.amount ?? 0);
        const label = row.transaction_type === "gift_receive"
          ? "استلام هدية"
          : row.transaction_type === "diamond_exchange"
            ? "تحويل الماس إلى عملات"
            : "حركة ماس";
        return (
          <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-sun-border bg-sun-soft px-3.5 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-gold-deep">{label}</p>
              <p className="mt-0.5 text-xs text-ink-soft">{dateTime.format(new Date(row.created_at))}</p>
            </div>
            <span className={"flex items-center gap-1 text-base font-bold " + (amount >= 0 ? "text-teal" : "text-destructive")}>
              <img src={diamond} alt="" className="size-5 object-contain" />
              {amount > 0 ? "+" : ""}{amount.toLocaleString("en-US")}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Recharges() {
  const { user, loading } = useAuthUser();
  const userId = user?.id ?? "";
  useRechargeRealtime(userId);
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
        return (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-sun-border bg-sun-soft px-3.5 py-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-lg font-bold text-gold-deep">
                <img src={coin} alt="" className="size-5 object-contain" />
                {r.coins}
              </p>
              <p className="mt-0.5 truncate text-xs text-ink-soft">
                {dateTime.format(new Date(r.created_at))}
                {rechargePrice(r) ? " · " + rechargePrice(r) : ""}
              </p>
            </div>
            <span className={`text-sm font-bold ${statusClass[status]}`}>{RECHARGE_STATUS_LABEL[status]}</span>
          </li>
        );
      })}
    </ul>
  );
}
