import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import coin from "@/assets/coin.webp";
import diamond from "@/assets/diamond.webp";
import { RecordsEmpty, RecordsScreen, TabMark, recordTabClass, recordTabsClass } from "@/components/rooms/records-screen";
import { useAuthUser } from "@/hooks/use-auth";
import { screenHead } from "@/lib/head";
import { fetchMyDiamondTransactions, fetchMyRecharges, keys } from "@/lib/rooms-data";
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
      {diamond ? <DiamondHistory /> : <Recharges />}
    </RecordsScreen>
  );
}

const statusClass: Record<RechargeStatus, string> = { pending: "text-ink-soft", approved: "text-teal", rejected: "text-destructive" };
const dateTime = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" });

function DiamondHistory() {
  const { user, loading } = useAuthUser();
  const userId = user?.id ?? "";
  const history = useQuery({
    queryKey: ["wallet-diamond-transactions", userId],
    queryFn: () => fetchMyDiamondTransactions(userId),
    enabled: !!user,
  });
  if (loading || (user && history.isPending)) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (!user) return <RecordsEmpty text="سجّل الدخول لعرض سجل الماس" />;
  if (history.isError) return <p role="alert" className="py-10 text-center text-sm text-destructive">تعذّر تحميل سجل الماس، حاول مرة أخرى.</p>;
  const rows = history.data ?? [];
  if (!rows.length) return <RecordsEmpty text="لا توجد حركات ماس حتى الآن" />;
  return (
    <ul className="space-y-2 px-3.5 pt-3">
      {rows.map((row) => {
        const amount = Number(row.amount ?? 0);
        const debit = amount < 0;
        return (
          <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-chip-border bg-surface px-3.5 py-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-base font-bold text-ink">
                <img src={diamond} alt="" className="size-5 object-contain" />
                {debit ? "خصم ماس للصرف" : "إضافة ماس"}
              </p>
              <p className="mt-0.5 truncate text-xs text-ink-soft">{dateTime.format(new Date(row.created_at))}</p>
            </div>
            <span className={`text-lg font-bold tabular-nums ${debit ? "text-destructive" : "text-teal"}`}>
              {debit ? "−" : "+"}{Math.abs(amount).toLocaleString("en-US")}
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
