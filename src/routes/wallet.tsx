import { useEffect, useState } from "react";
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
import { useCoinBalance, useDiamondBalance, useRechargeRealtime } from "@/hooks/use-wallet";
import { exchangeDiamondsForCoins, fetchMyRecharges, fetchRechargeDirectory, fetchRechargePackages, fetchRechargePaymentMethods, keys, requestRecharge, type RechargePackage } from "@/lib/rooms-data";
import { EXCHANGE_OPTIONS, canExchange, diamondsForCoins } from "@/lib/wallet-catalog";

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

type CoinPackage = RechargePackage;

function packagePrice(p: CoinPackage) {
  const local = p.local_prices?.EG ?? p.local_prices?.Egypt;
  if (local?.amount != null && local.currency) {
    return new Intl.NumberFormat("ar-EG", { style: "currency", currency: local.currency }).format(Number(local.amount));
  }
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(p.price_usd));
}

function Coins() {
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  useRechargeRealtime(userId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const balance = useCoinBalance();
  const [target, setTarget] = useState<CoinPackage | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(null);
  const mine = useQuery({ queryKey: keys.myRecharges(userId), queryFn: () => fetchMyRecharges(userId), enabled: !!user });
  const packages = useQuery({ queryKey: ["recharge-packages"], queryFn: fetchRechargePackages });
  const agents = useQuery({ queryKey: keys.rechargeDirectory(), queryFn: fetchRechargeDirectory, enabled: !!user });
  const paymentMethods = useQuery({ queryKey: ["recharge-payment-methods"], queryFn: fetchRechargePaymentMethods, enabled: !!user });
  useEffect(() => {
    const methods = paymentMethods.data ?? [];
    if (!methods.some((method) => method.id === paymentMethodId)) setPaymentMethodId(methods[0]?.id ?? null);
  }, [paymentMethods.data, paymentMethodId]);
  const selectedPaymentMethod = paymentMethods.data?.find((method) => method.id === paymentMethodId) ?? null;
  const waiting = () => toast("لديك طلب شحن قيد المراجعة، انتظر رد المدير");

  const send = useMutation({
    mutationFn: (item: CoinPackage) => requestRecharge(item.id, paymentMethodId),
    onSuccess: () => {
      toast("تم إرسال طلب الشحن إلى الإدارة، وسيُضاف الرصيد بعد اعتماد الطلب");
      setTarget(null);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "تعذّر إرسال طلب الشحن، حاول مرة أخرى"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.myRecharges(userId) }),
  });

  const choose = (p: CoinPackage) => {
    if (!user) return toast("سجّل الدخول أولًا للشحن", { action: { label: "دخول", onClick: () => void navigate({ to: "/auth" }) } });
    if (!mine.data || packages.isPending || paymentMethods.isPending) return toast("جارٍ تحميل بيانات الشحن وطرق الدفع، حاول بعد لحظة");
    if (mine.data.some((request) => request.status === "pending")) return waiting();
    return setTarget(p);
  };

  return (
    <>
      <p className="flex items-center justify-center gap-2 pb-6 pt-7" aria-label={`رصيد العملات ${balance}`}>
        <img src={coin} alt="" className="size-10 object-contain" />
        <span className="text-[2.75rem] font-bold leading-none text-sun">{balance}</span>
      </p>
      <p className="mx-4 mb-3 rounded-xl border border-sun-border bg-sun-soft px-3 py-2 text-center text-xs text-ink-soft">
        باقات الشحن ووسائل الدفع تُحمّل مباشرة من قاعدة البيانات. لا يُضاف الرصيد إلا بعد اعتماد طلب الشحن من الإدارة.
      </p>
      {paymentMethods.isError ? <p role="alert" className="mx-4 mb-3 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-center text-xs text-destructive">تعذر تحميل وسائل الدفع. يمكنك إرسال طلب يدوي للإدارة.</p> : null}
      {!paymentMethods.isPending && !paymentMethods.isError && (paymentMethods.data?.length ?? 0) === 0 ? (
        <p className="mx-4 mb-3 rounded-xl border border-sun-border bg-sun-soft px-3 py-2 text-center text-xs text-ink-soft">
          لا توجد وسيلة دفع إلكترونية مفعّلة الآن؛ يمكنك إرسال طلب الشحن للإدارة للمراجعة اليدوية.
        </p>
      ) : null}
      {(paymentMethods.data?.length ?? 0) > 0 ? (
        <section className="mx-3.5 mb-3 rounded-xl border border-sun-border bg-surface p-3.5">
          <h3 className="text-sm font-bold text-ink">وسيلة الدفع</h3>
          <div className="mt-2 space-y-2">
            {paymentMethods.data?.map((method) => (
              <div key={method.id} className="rounded-lg border border-chip-border bg-sun-soft p-2.5">
                <button type="button" aria-pressed={paymentMethodId === method.id} onClick={() => setPaymentMethodId(method.id)} className={`flex w-full items-center justify-between gap-2 text-start ${paymentMethodId === method.id ? "font-bold text-teal" : "text-ink"}`}>
                  <span>{method.name}</span>
                  <span className="text-xs">{paymentMethodId === method.id ? "✓ محددة" : method.currency_code}</span>
                </button>
                {method.description ? <p className="mt-1 text-xs text-ink-soft">{method.description}</p> : null}
                {Number(method.fee_percent) > 0 ? <p className="mt-1 text-[11px] text-ink-soft">رسوم الخدمة: {Number(method.fee_percent)}%</p> : null}
                {method.payment_url && (method.payment_url.startsWith("https://") || method.payment_url.startsWith("http://")) ? <a href={method.payment_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-bold text-teal underline">فتح وسيلة الدفع</a> : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}
      <section className="mx-3.5 mb-3 rounded-xl border border-sun-border bg-surface p-3.5">
        <h3 className="text-sm font-bold text-ink">وكلاء الشحن المتاحون</h3>
        {!user ? <p className="py-3 text-xs text-ink-soft">سجّل الدخول لعرض وكلاء الشحن.</p> : agents.isPending ? <p className="py-3 text-xs text-ink-soft">جارٍ تحميل الوكلاء…</p> : null}
        {agents.isError ? <p role="alert" className="py-3 text-xs text-destructive">تعذّر تحميل قائمة الوكلاء.</p> : null}
        {!agents.isPending && !agents.isError && (agents.data?.length ?? 0) === 0 ? <p className="py-3 text-xs text-ink-soft">لا يوجد وكيل شحن متاح حاليًا.</p> : null}
        <ul className="mt-2 space-y-2">
          {(agents.data ?? []).map((agent: any) => {
            const rawContact = String(agent.contact_phone ?? "").trim();
            const contactIsUrl = rawContact.startsWith("https://") || rawContact.startsWith("http://");
            const contactUrl = String(agent.whatsapp_url ?? "").trim() || (contactIsUrl ? rawContact : "");
            const phone = contactIsUrl ? "" : rawContact.replace(/[^0-9+]/g, "");
            const pageUrl = String(agent.page_url ?? "").trim();
            return (
              <li key={agent.id} className="rounded-lg border border-chip-border bg-sun-soft px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-ink">{agent.display_name || "وكيل شحن"}</span>
                  <span className="text-xs text-ink-soft">وكيل #{agent.agent_number}</span>
                </div>
                <p className="mt-1 text-xs text-ink-soft">UID: {agent.public_id ?? agent.uid ?? "—"}{agent.agency_name ? " · " + agent.agency_name : ""}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs font-bold text-teal">
                  {contactUrl && (contactUrl.startsWith("https://") || contactUrl.startsWith("http://")) ? <a href={contactUrl} target="_blank" rel="noreferrer">واتساب / تواصل</a> : null}
                  {phone ? <a href={"tel:" + phone}>اتصال: {rawContact}</a> : null}
                  {pageUrl && (pageUrl.startsWith("https://") || pageUrl.startsWith("http://")) ? <a href={pageUrl} target="_blank" rel="noreferrer">صفحة الوكيل</a> : null}
                  {!contactUrl && !phone && !pageUrl ? <span className="font-normal text-ink-soft">لم يضف الوكيل وسيلة تواصل بعد.</span> : null}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      {packages.isPending ? <p className="py-8 text-center text-sm text-ink-soft">جارٍ تحميل باقات الشحن…</p> : null}
      {packages.isError ? <p role="alert" className="py-8 text-center text-sm text-destructive">تعذّر تحميل باقات الشحن. أعد المحاولة لاحقًا.</p> : null}
      {!packages.isPending && !packages.isError && (packages.data?.length ?? 0) === 0 ? (
        <p className="py-8 text-center text-sm text-ink-soft">لا توجد باقات شحن مفعّلة حاليًا.</p>
      ) : null}
      <ul className="space-y-2.5 px-3.5">
        {(packages.data ?? []).map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => choose(p)}
              disabled={send.isPending}
              className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-sun-border bg-sun-soft px-3.5 py-3.5 text-start disabled:opacity-50"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <img src={coin} alt="" className="size-6 shrink-0 object-contain" />
                <span className="truncate text-xl font-bold text-gold-deep">{Number(p.total_coins ?? (p.base_coins + p.bonus_coins)).toLocaleString("en-US")}</span>
                {p.bonus_coins > 0 ? <span className="shrink-0 text-[10px] text-teal">+{p.bonus_coins.toLocaleString("en-US")} هدية</span> : null}
              </span>
              <span className="rounded-full border border-sun px-3 py-1 text-[13px] text-sun">{packagePrice(p)}</span>
            </button>
          </li>
        ))}
      </ul>

      <ConfirmCard
        open={target !== null}
        onOpenChange={(open) => (open ? null : setTarget(null))}
        message={<>هل تؤكد طلب شحن {target ? Number(target.total_coins ?? (target.base_coins + target.bonus_coins)).toLocaleString("en-US") : ""} عملة بسعر {target ? packagePrice(target) : ""}؟</>}
        note={selectedPaymentMethod ? <>سيُرسل الطلب باستخدام {selectedPaymentMethod.name}، ولا تُضاف العملات إلا بعد الاعتماد.</> : "سيُرسل الطلب إلى الإدارة للمراجعة اليدوية، ولا تُضاف العملات إلا بعد الاعتماد."}
        confirmLabel="إرسال طلب الشحن"
        onConfirm={() => (target ? send.mutate(target) : null)}
      />
    </>
  );
}

function Diamonds() {
  const { user } = useAuthUser();
  const balance = useDiamondBalance();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<number | null>(null);
  const [custom, setCustom] = useState<string | null>(null);
  const coins = custom === null ? (selected ?? 0) : Number(custom);

  const exchangeMutation = useMutation({
    mutationFn: (amount: number) => exchangeDiamondsForCoins(amount),
    onSuccess: () => {
      toast.success("تم صرف الماس وإضافة العملات إلى محفظتك");
      void queryClient.invalidateQueries({ queryKey: keys.coinBalance(user?.id ?? "") });
      void queryClient.invalidateQueries({ queryKey: keys.diamondBalance(user?.id ?? "") });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر صرف الماس"),
  });

  const exchange = () => {
    if (!user) return toast("سجّل الدخول أولًا لصرف الماس");
    if (!Number.isInteger(coins) || coins <= 0 || coins > 6000000) return toast("اختر عددًا صحيحًا من العملات لا يتجاوز 6,000,000");
    if (!canExchange(balance, coins)) return toast.error("رصيد الماس غير كافٍ");
    exchangeMutation.mutate(coins);
  };

  return (
    <div className="px-3.5 pt-2">
      <div className="frame-gold rounded-2xl p-[3px] shadow-[var(--shadow-card)]">
        <div className="panel-emerald rounded-[13px] px-6 pb-5 pt-4 text-on-media">
          <p className="text-lg">ميزان الماس</p>
          <p className="mt-1 flex items-center gap-1.5 text-[2.5rem] font-bold leading-none">
            <img src={diamond} alt="" className="size-9 object-contain" />
            {balance.toLocaleString("en-US")}
          </p>
        </div>
      </div>
      <p className="mt-3 text-[15px] text-ink">يتم صرف الماس بنسبة 2 ماسة لكل عملة، وتُضاف العملات فور نجاح العملية.</p>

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
                <span className="text-[17px] font-bold text-ink">{amount.toLocaleString("en-US")}</span>
                <span className="mt-1 flex w-full items-center justify-center gap-0.5 rounded-full bg-sky py-1 text-[13px] font-bold text-gem">
                  <img src={diamond} alt="" className="size-4 object-contain" />
                  {diamondsForCoins(amount).toLocaleString("en-US")}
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
              max={6000000}
              step={1}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="عدد العملات"
              aria-label="عدد العملات"
              className="h-10 bg-surface text-base"
            />
            <span className="flex items-center gap-1 text-sm font-bold text-gem">
              <img src={diamond} alt="" className="size-4 object-contain" />
              {Number.isInteger(coins) && coins > 0 ? diamondsForCoins(coins).toLocaleString("en-US") : 0}
            </span>
          </div>
        ) : null}
      </div>

      <button type="button" disabled={exchangeMutation.isPending} onClick={exchange} className="mt-5 h-12 w-full rounded-full border border-sun bg-surface text-lg text-sun disabled:opacity-50">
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
