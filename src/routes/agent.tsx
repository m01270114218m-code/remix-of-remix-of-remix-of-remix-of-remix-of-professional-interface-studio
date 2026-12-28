import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import coin from "@/assets/coin.webp";
import { ConfirmCard } from "@/components/rooms/confirm-card";
import { HallPanel, HallScreen, hallInput } from "@/components/rooms/hall-screen";
import { AgencyPublishedContent } from "@/components/rooms/agency-published-content";
import { icon3d } from "@/components/rooms/icons3d";
import { SignInGate } from "@/components/rooms/settings-screen";
import { screenHead } from "@/lib/head";
import { agentTransfer, fetchAgent, fetchAgentTransfers, fetchMyRechargeAgency, fetchPublishedAgencyEvents, fetchRechargeAgencyAgents, fetchRechargeAgencyBanners, findAccount, keys, timeAgo, updateAgentContact } from "@/lib/rooms-data";

export const Route = createFileRoute("/agent")({
  head: () => screenHead("وكيل الشحن", "رصيد وكيل الشحن وتحويل العملات إلى المستخدمين."),
  component: () => (
    <HallScreen title="وكيل الشحن">
      <SignInGate>{(userId) => <Agent userId={userId} />}</SignInGate>
    </HallScreen>
  ),
});

function Agent({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const agent = useQuery({ queryKey: keys.agent(userId), queryFn: () => fetchAgent(userId) });
  const agency = useQuery({ queryKey: keys.myRechargeAgency(userId), queryFn: () => fetchMyRechargeAgency(userId) });
  const publishedEvents = useQuery({ queryKey: ["published-agency-events"], queryFn: fetchPublishedAgencyEvents, staleTime: 30_000, refetchInterval: 30_000 });
  const publishedBanners = useQuery({ queryKey: ["recharge-agency-banners", agency.data?.id], queryFn: () => fetchRechargeAgencyBanners(agency.data!.id), enabled: !!agency.data, staleTime: 30_000, refetchInterval: 30_000 });
  const authorized = !!agent.data?.active || !!agency.data;
  useEffect(() => {
    if (!agent.isPending && !agency.isPending && !agent.isError && !agency.isError && !authorized) {
      void navigate({ to: "/", search: { tab: "me" }, replace: true });
    }
  }, [agent.isPending, agent.isError, agency.isPending, agency.isError, authorized, navigate]);

  if (agent.isPending || agency.isPending) return <p className="py-10 text-center text-sm">جارٍ التحميل…</p>;
  if (agent.isError || agency.isError) return <p role="alert" className="py-10 text-center text-sm">تعذّر التحميل، أعد المحاولة لاحقًا.</p>;
  if (agency.data) return (
    <>
      <RechargeAgencyOwner agency={agency.data} />
      <AgencyPublishedContent events={publishedEvents.data ?? []} eventsLoading={publishedEvents.isPending} banners={publishedBanners.data ?? []} bannersLoading={publishedBanners.isPending} />
      {agent.data?.active && <Desk userId={userId} balance={agent.data.balance} contact={agent.data.contact} agencyId={agency.data.id} />}
    </>
  );
  if (agent.data?.active) return <Desk userId={userId} balance={agent.data.balance} contact={agent.data.contact} />;
  return null;
}

function RechargeAgencyOwner({ agency }: { agency: NonNullable<Awaited<ReturnType<typeof fetchMyRechargeAgency>>> }) {
  const agents = useQuery({ queryKey: keys.rechargeAgencyAgents(agency.id), queryFn: () => fetchRechargeAgencyAgents(agency.id) });
  return (
    <>
      <HallPanel>
        <div className="flex items-center gap-3">
          <img src={agency.logo_url || icon3d.agent} alt="" className="size-16 rounded-xl object-contain" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-gold">{agency.name}</p>
            <p className="text-sm text-on-media/80" dir="ltr">ID: {agency.agency_code}</p>
            <p className="text-xs text-on-media/70">حالة الوكالة: {agency.status}</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-hall-box p-3"><p className="text-xs text-on-media/70">رصيد عمولة الوكالة</p><p className="mt-1 text-xl font-bold text-gold">{Number(agency.commission_balance_coins ?? 0).toLocaleString("en-US")}</p></div>
          <div className="rounded-xl bg-hall-box p-3"><p className="text-xs text-on-media/70">نسبة العمولة</p><p className="mt-1 text-xl font-bold text-gold">{Number(agency.commission_percent ?? 0)}%</p></div>
          <div className="rounded-xl bg-hall-box p-3"><p className="text-xs text-on-media/70">التارجت الشهري</p><p className="mt-1 font-bold text-gold">{Number(agency.monthly_target_coins ?? 0).toLocaleString("en-US")} عملة</p></div>
          <div className="rounded-xl bg-hall-box p-3"><p className="text-xs text-on-media/70">الحد الأقصى للوكلاء</p><p className="mt-1 font-bold text-gold">{Number(agency.max_agents ?? 0).toLocaleString("en-US")}</p></div>
        </div>
        {agency.contact_phone ? <p className="mt-2 rounded-xl bg-hall-box px-3 py-2 text-sm" dir="ltr">التواصل: {agency.contact_phone}</p> : null}
        {agency.contact_url ? <p className="mt-2 break-all rounded-xl bg-hall-box px-3 py-2 text-sm" dir="ltr">{agency.contact_url}</p> : null}
      </HallPanel>
      <HallPanel title={`وكلاء الوكالة (${agents.data?.length ?? 0})`}>
        {agents.isPending ? <p className="text-sm">جارٍ تحميل الوكلاء…</p> : agents.isError ? <p role="alert" className="text-sm">تعذّر تحميل قائمة الوكلاء.</p> : !agents.data?.length ? <p className="text-sm text-on-media/75">لا يوجد وكلاء مرتبطون بهذه الوكالة حتى الآن.</p> : (
          <ul className="divide-y divide-gold/25">
            {agents.data.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0"><span className="block truncate text-sm font-bold">{item.profile?.display_name ?? item.display_name ?? "وكيل شحن"}</span><span className="block text-xs text-on-media/70">ID: {item.profile?.public_id ?? "—"} · {item.status}</span></span>
              <span className="text-sm font-bold text-gold">{Number(item.available_coins ?? 0).toLocaleString("en-US")}</span>
            </li>)}
          </ul>
        )}
      </HallPanel>
    </>
  );
}

function Desk({ userId, balance, contact, agencyId }: { userId: string; balance: number; contact: string; agencyId?: string }) {
  const queryClient = useQueryClient();
  const [id, setId] = useState("");
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState(contact);
  const [target, setTarget] = useState<{ publicId: number; name: string; coins: number } | null>(null);
  const history = useQuery({ queryKey: keys.agentTransfers(userId), queryFn: () => fetchAgentTransfers(userId) });
  const now = Date.now();

  const lookup = useMutation({
    mutationFn: (v: { publicId: number; coins: number }) => findAccount(v.publicId),
    onSuccess: (account, v) => (account ? setTarget({ ...v, name: account.display_name }) : toast.error("لا يوجد حساب بهذا المعرّف")),
    onError: () => toast.error("تعذّر البحث، حاول مرة أخرى"),
  });
  const send = useMutation({
    mutationFn: (v: { publicId: number; coins: number }) => agentTransfer(v.publicId, v.coins),
    onSuccess: () => {
      toast("تم شحن الحساب");
      setId("");
      setAmount("");
    },
    onError: () => toast.error("تعذّر التحويل، تأكد من رصيدك"),
    onSettled: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.agent(userId) }),
      queryClient.invalidateQueries({ queryKey: ["wallet"] }),
      ...(agencyId ? [
        queryClient.invalidateQueries({ queryKey: keys.myRechargeAgency(userId) }),
        queryClient.invalidateQueries({ queryKey: keys.rechargeAgencyAgents(agencyId) }),
      ] : []),
    ]),
  });
  const saveContact = useMutation({
    mutationFn: () => updateAgentContact(userId, phone),
    onSuccess: () => toast("تم الحفظ"),
    onError: () => toast.error("تعذّر الحفظ"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.agent(userId) }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const publicId = Number(id.trim());
    const coins = Number(amount);
    if (!Number.isInteger(publicId) || publicId <= 0) return toast("أدخل معرّف المستخدم UID");
    if (!Number.isInteger(coins) || coins <= 0) return toast("أدخل عدد العملات");
    if (coins > balance) return toast.error("رصيدك لا يكفي");
    return lookup.mutate({ publicId, coins });
  };

  return (
    <>
      <HallPanel>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm text-on-media/80">رصيد الوكالة</p>
            <p className="mt-1 flex items-center gap-1.5 text-3xl font-bold text-gold">
              <img src={coin} alt="" className="size-8 object-contain" />
              {balance}
            </p>
          </div>
          <img src={icon3d.agent} alt="" className="size-20 object-contain" />
        </div>
      </HallPanel>

      <HallPanel title="شحن حساب">
        <form onSubmit={submit} className="space-y-2.5">
          <input value={id} onChange={(e) => setId(e.target.value)} inputMode="numeric" placeholder="معرّف المستخدم UID" aria-label="معرّف المستخدم" className={hallInput} />
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" placeholder="عدد العملات" aria-label="عدد العملات" className={hallInput} />
          <button type="submit" disabled={lookup.isPending || send.isPending} className="btn-gold h-11 w-full rounded-full text-base disabled:opacity-60">
            تحويل العملات
          </button>
        </form>
      </HallPanel>

      <HallPanel title="رقم التواصل">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveContact.mutate();
          }}
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"
        >
          <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={60} placeholder="رقم واتساب أو وسيلة تواصل" aria-label="وسيلة التواصل" className={hallInput} />
          <button type="submit" disabled={saveContact.isPending} className="btn-gold h-11 rounded-full px-5">
            حفظ
          </button>
        </form>
      </HallPanel>

      <HallPanel title="سجل التحويلات">
        {history.isPending ? (
          <p className="text-sm">جارٍ التحميل…</p>
        ) : (history.data ?? []).length === 0 ? (
          <p className="text-sm text-on-media/75">لا توجد تحويلات بعد.</p>
        ) : (
          <ul className="divide-y divide-gold/25">
            {(history.data ?? []).map((t) => (
              <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{t.recipient?.display_name ?? "مستخدم"}</span>
                  <span className="block text-xs text-on-media/70">
                    UID:{t.recipient?.public_id} · {timeAgo(t.created_at, now)}
                  </span>
                </span>
                <span className="flex items-center gap-1 font-bold text-gold">
                  <img src={coin} alt="" className="size-4 object-contain" />
                  {t.coins}
                </span>
              </li>
            ))}
          </ul>
        )}
      </HallPanel>

      <ConfirmCard
        open={target !== null}
        onOpenChange={(o) => (o ? null : setTarget(null))}
        message={<>هل تؤكد تحويل {target?.coins} عملة إلى «{target?.name}» (UID:{target?.publicId})؟</>}
        note="لا يمكن استرجاع التحويل."
        confirmLabel="تاكيد التحويل"
        onConfirm={() => (target ? send.mutate(target) : null)}
      />
    </>
  );
}
