import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ScrollText } from "lucide-react";
import { toast } from "sonner";

import coin from "@/assets/coin.webp";
import chest from "@/assets/coins-chest.webp";
import pile from "@/assets/coins-pile.webp";
import diamond from "@/assets/diamond.webp";
import { ScreenHeader } from "@/components/rooms/screen-header";
import { ConfirmCard } from "@/components/rooms/confirm-card";
import { Input } from "@/components/ui/input";
import { useAuthUser } from "@/hooks/use-auth";
import { useCoinBalance } from "@/hooks/use-wallet";
import { exchangeDiamondsForCoins, fetchDiamondBalance, fetchMyRecharges, keys, requestRecharge } from "@/lib/rooms-data";
import { COIN_PACKAGES, EXCHANGE_OPTIONS, canExchange, canRequestRecharge, diamondsForCoins, formatEgp } from "@/lib/wallet-catalog";

export const Route = createFileRoute("/wallet")({
  validateSearch: (search: Record<string, unknown>): { tab?: "diamond" } => (search["tab"] === "diamond" ? { tab: "diamond" } : {}),
  head: () => ({
    meta: [
      { title: "المحفظة — غرف الصوت" },
      { name: "description", content: "اشحن العملات الذهبية واصرف الماس إلى عملات من محفظتك." },
      { property: "og:title", content: "المحفظة — غرف الصوت" },
      { property: "og:description", content: "اشحن العملات الذهبية واصرف الماس إلى عملات من محفظتك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Wallet,
});

function exchangeArt(coins: number) {
  if (coins >= 3000000) return chest;
  return coins >= 1500000 ? pile : coin;
}

type CoinPackage = (typeof COIN_PACKAGES)[number];

function Coins() {
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const balance = useCoinBalance();
  const [target, setTarget] = useState<CoinPackage | null>(null);
  const mine = useQuery({ queryKey: keys.myRecharges(userId), queryFn: () => fetchMyRecharges(userId), enabled: !!user });
  const waiting = () => toast("لديك طلب شحن قيد المراجعة، انتظر رد المدير");

  const send = useMutation({
    mutationFn: (coins: number) => requestRecharge(userId, coins),
    onSuccess: () => toast("تم إرسال طلب الشحن، بانتظار موافقة المدير"),
    onError: (err) => (err instanceof Error && err.message === "pending" ? waiting() : toast.error(err instanceof Error ? err.message : "تعذّر إرسال الطلب، حاول مرة أخرى")),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.myRecharges(userId) }),
  });

  const choose = (p: CoinPackage) => {
    if (!user) return toast("سجّل الدخول أولًا للشحن", { action: { label: "دخول", onClick: () => void navigate({ to: "/auth" }) } });
    if (!mine.data) return toast("جارٍ التحميل، حاول بعد لحظة");
    if (!canRequestRecharge(p.coins, mine.data.map((r) => r.status))) return waiting();
    return setTarget(p);
  };

  return (
    <>
      <p className="flex items-center justify-center gap-2 pb-9 pt-7" aria-label={`رصيد العملات ${balance}`}>
        <img src={coin} alt="" className="size-10 object-contain" />
        <span className="text-[2.75rem] font-bold leading-none text-sun">{balance}</span>
      </p>
      <ul className="space-y-2.5 px-3.5">
        {COIN_PACKAGES.map((p) => (
          <li key={p.coins}>
            <button
              type="button"
              onClick={() => choose(p)}
              className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-sun-border bg-sun-soft px-3.5 py-3.5 text-start"
            >
              <span className="flex items-center gap-1.5">
                <img src={coin} alt="" className="size-6 object-contain" />
                <span className="text-xl font-bold text-gold-deep">{p.coins}</span>
              </span>
              <span className="rounded-full border border-sun px-3 py-1 text-[13px] text-sun">{formatEgp(p.priceEgp)}</span>
            </button>
          </li>
        ))}
      </ul>

      <ConfirmCard
        open={target !== null}
        onOpenChange={(open) => (open ? null : setTarget(null))}
        message={<>هل تؤكد طلب شحن {target?.coins} عملة ذهبية بسعر {target ? formatEgp(target.priceEgp) : ""}؟</>}
        note="يُرسل الطلب إلى المدير وتُضاف العملات إلى رصيدك بعد موافقته."
        confirmLabel="تاكيد الطلب"
        onConfirm={() => (target ? send.mutate(target.coins) : null)}
      />
    </>
  );
}

function Diamonds() {
  const { user } = useAuthUser();
  const queryClient = useQueryClient();
  const diamondQuery = useQuery({
    queryKey: ["wallet-diamonds", user?.id],
    queryFn: () => fetchDiamondBalance(user!.id),
    enabled: !!user,
  });
  const diamondBalance = diamondQuery.data ?? 0;
  const [selected, setSelected] = useState<number | null>(null);
  const [custom, setCustom] = useState<string | null>(null);
  const coins = custom === null ? (selected ?? 0) : Number(custom);
  const exchangeMutation = useMutation({
    mutationFn: (amount: number) => exchangeDiamondsForCoins(amount),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["wallet-diamonds", user?.id] }),
        queryClient.invalidateQueries({ queryKey: keys.coinBalance(user?.id ?? "") }),
        queryClient.invalidateQueries({ queryKey: ["profile", user?.id] }),
        queryClient.invalidateQueries({ queryKey: ["wallet-diamond-transactions", user?.id] }),
      ]);
      toast.success("تم الصرف وإضافة العملات إلى رصيد حسابك");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر صرف الماس"),
  });

  const exchange = () => {
    if (!user) return toast("سجّل الدخول أولًا لصرف الماس");
    if (diamondQuery.isPending) return toast("جارٍ تحميل رصيد الماس");
    if (diamondQuery.isError) return toast.error("تعذر قراءة رصيد الماس من الحساب");
    if (!Number.isInteger(coins) || coins <= 0) return toast("اختر عدد العملات أولًا");
    if (!canExchange(diamondBalance, coins)) return toast.error("رصيد الماس غير كافٍ");
    exchangeMutation.mutate(coins);
  };

  return (
    <div className="px-3.5 pt-2">
      <div className="frame-gold rounded-2xl p-[3px] shadow-[var(--shadow-card)]">
        <div className="panel-emerald rounded-[13px] px-6 pb-5 pt-4 text-on-media">
          <p className="text-lg">ميزان الماس</p>
          <p className="mt-1 flex items-center gap-1.5 text-[2.5rem] font-bold leading-none">
            <img src={diamond} alt="" className="size-9 object-contain" />
            {diamondBalance}
          </p>
        </div>
      </div>
      <p className="mt-3 text-[15px] text-ink">سيتم إضافة العملات الذهبية على الفور بعد الصرف</p>

      <ul className="mt-3 grid grid-cols-3 gap-2">
        {EXCHANGE_OPTIONS.map((amount) => {
          const active = custom === null && selected === amount;
          return (
            <li key={amount}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setCustom(null);
                  setSelected(amount);
                }}
                className={`flex w-full flex-col items-center rounded-xl border bg-surface p-1.5 ${active ? "border-sun ring-2 ring-sun/40" : "border-chip-border"}`}
              >
                <img src={exchangeArt(amount)} alt="" loading="lazy" className="h-16 w-auto object-contain" />
                <span className="text-[17px] font-bold text-ink">{amount}</span>
                <span className="mt-1 flex w-full items-center justify-center gap-0.5 rounded-full bg-sky py-1 text-[13px] font-bold text-gem">
                  <img src={diamond} alt="" className="size-4 object-contain" />
                  {diamondsForCoins(amount)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 rounded-xl border border-chip-border bg-surface px-3.5 py-3">
        <button type="button" onClick={() => setCustom(custom === null ? "" : null)} aria-expanded={custom !== null} className="flex w-full items-center gap-2 text-[15px] text-ink">
          <span className="grid size-6 place-items-center rounded-full bg-sun text-on-media">
            <Plus className="size-4" strokeWidth={3} />
          </span>
          تخصيص عدد القطع النقدية
        </button>
        {custom !== null ? (
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="عدد العملات"
              aria-label="عدد العملات"
              className="h-10 bg-surface text-base"
            />
            <span className="flex items-center gap-1 text-sm font-bold text-gem">
              <img src={diamond} alt="" className="size-4 object-contain" />
              {Number.isInteger(coins) && coins > 0 ? diamondsForCoins(coins) : 0}
            </span>
          </div>
        ) : null}
      </div>

      <button type="button" onClick={exchange} disabled={exchangeMutation.isPending || diamondQuery.isPending} className="mt-5 h-12 w-full rounded-full border border-sun bg-surface text-lg text-sun disabled:opacity-50">
        {exchangeMutation.isPending ? "جارٍ الصرف…" : "أصرف الآن"}
      </button>
    </div>
  );
}

function Wallet() {
  const { tab } = Route.useSearch();
  const tabs = [
    { label: "عملة ذهبية", search: {}, active: tab === undefined },
    { label: "الماس", search: { tab: "diamond" as const }, active: tab === "diamond" },
  ];

  return (
    <div className="min-h-dvh bg-stage">
      <main className="relative mx-auto min-h-dvh w-full max-w-[480px] bg-surface pb-[calc(env(safe-area-inset-bottom)+2rem)] font-sans text-ink">
        <div className="absolute inset-x-0 top-0 h-64 bg-linear-to-b from-teal/75 via-mint to-surface" />
        <div className="relative">
          <ScreenHeader
            title="محفظة"
            action={
              <Link to="/records/wallet" search={tab === "diamond" ? { tab: "diamond" } : {}} aria-label="سجل المحفظة" className="grid size-9 place-items-center">
                <ScrollText className="size-6" />
              </Link>
            }
          />
          <nav className="mt-3 grid grid-cols-2 text-center" aria-label="أقسام المحفظة">
            {tabs.map((t) => (
              <Link
                key={t.label}
                to="/wallet"
                search={t.search}
                replace
                aria-current={t.active ? "page" : undefined}
                className={`relative justify-self-center pb-2.5 text-xl ${t.active ? "font-bold text-ink" : "text-ink-soft"}`}
              >
                {t.label}
                {t.active ? (
                  <svg viewBox="0 0 24 8" className="absolute bottom-0 left-1/2 h-2 w-6 -translate-x-1/2 text-teal" aria-hidden="true">
                    <path d="M2 2 Q12 9 22 2" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                  </svg>
                ) : null}
              </Link>
            ))}
          </nav>
          {tab === "diamond" ? <Diamonds /> : <Coins />}
        </div>
      </main>
    </div>
  );
}
