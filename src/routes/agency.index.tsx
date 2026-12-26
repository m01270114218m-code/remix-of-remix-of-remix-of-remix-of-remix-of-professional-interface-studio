import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, MessageCircle, UserMinus } from "lucide-react";
import { toast } from "sonner";

import mask from "@/assets/mask.webp";
import { FamilyLogo } from "@/components/rooms/bits";
import { ConfirmCard } from "@/components/rooms/confirm-card";
import { HallPanel, HallScreen, hallInput } from "@/components/rooms/hall-screen";
import { AgencyPublishedContent } from "@/components/rooms/agency-published-content";
import { icon3d } from "@/components/rooms/icons3d";
import { SignInGate } from "@/components/rooms/settings-screen";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { screenHead } from "@/lib/head";
import {
  acceptAgencyHost,
  fetchAgencyHosts,
  fetchAgencyRequests,
  fetchMyAgency,
  fetchPublishedAgencyBanners,
  fetchPublishedAgencyEvents,
  keys,
  removeAgencyHost,
  removeAgencyRequest,
  updateAgency,
  type Agency,
} from "@/lib/rooms-data";

export const Route = createFileRoute("/agency/")({
  head: () => screenHead("وكالتي", "مركز الوكالة: المضيفون والطلبات والإحصاءات."),
  component: () => (
    <HallScreen title="وكالتي">
      <SignInGate>{(userId) => <Center userId={userId} />}</SignInGate>
    </HallScreen>
  ),
});

const loadingText = <p className="py-10 text-center text-sm text-on-media/80">جارٍ التحميل…</p>;
const failed = () => toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى");
const date = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date(iso));

function Center({ userId }: { userId: string }) {
  const mine = useQuery({ queryKey: keys.myAgency(userId), queryFn: () => fetchMyAgency(userId) });
  const publishedEvents = useQuery({ queryKey: ["published-agency-events", mine.data?.agency.id], queryFn: () => fetchPublishedAgencyEvents(mine.data?.agency.id), enabled: !!mine.data, staleTime: 30_000, refetchInterval: 30_000 });
  const publishedBanners = useQuery({ queryKey: ["published-agency-banners"], queryFn: fetchPublishedAgencyBanners, enabled: !!mine.data, staleTime: 30_000, refetchInterval: 30_000 });
  if (mine.isPending) return loadingText;
  if (mine.isError) return <p role="alert" className="py-10 text-center text-sm">تعذّر التحميل، أعد المحاولة لاحقًا.</p>;
  if (!mine.data) return null;
  return mine.data.role === "owner" ? (
    <Owner userId={userId} agency={mine.data.agency} events={publishedEvents.data ?? []} eventsLoading={publishedEvents.isPending} banners={publishedBanners.data ?? []} bannersLoading={publishedBanners.isPending} />
  ) : (
    <Host userId={userId} agency={mine.data.agency} joinedAt={mine.data.joinedAt} events={publishedEvents.data ?? []} eventsLoading={publishedEvents.isPending} banners={publishedBanners.data ?? []} bannersLoading={publishedBanners.isPending} />
  );
}

function AgencyCard({ agency }: { agency: Agency }) {
  return (
    <HallPanel>
      {agency.cover_url ? <img src={agency.cover_url} alt="" loading="lazy" className="mb-3 block aspect-[16/5] w-full rounded-xl object-cover" /> : null}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <FamilyLogo url={agency.logo_url} name={agency.name} className="size-20 rounded-2xl text-3xl ring-2 ring-gold" />
        <div className="min-w-0">
          <p className="truncate text-xl font-bold">{agency.name}</p>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(String(agency.public_id || agency.id));
              toast("تم نسخ ID الوكالة");
            }}
            className="mt-1 flex items-center gap-1 text-sm text-gold"
            aria-label="نسخ ID الوكالة"
            dir="ltr"
          >
            <Copy className="size-3.5" />
            ID:{agency.public_id}
          </button>
          <p className="truncate text-xs text-on-media/75">
            الوكيل: {agency.owner?.display_name ?? "مستخدم"} · {agency.hosts} مضيف
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-hall-box p-3"><p className="text-xs text-on-media/70">التارجت الشهري</p><p className="mt-1 font-bold text-gold">{Number(agency.monthly_target_points ?? 0).toLocaleString("en-US")} نقطة</p></div>
        <div className="rounded-xl bg-hall-box p-3"><p className="text-xs text-on-media/70">عمولة الوكالة</p><p className="mt-1 font-bold text-gold">{Number(agency.commission_percent ?? 0)}%</p></div>
        <div className="rounded-xl bg-hall-box p-3"><p className="text-xs text-on-media/70">الحد الأقصى للمضيفين</p><p className="mt-1 font-bold text-gold">{Number(agency.max_hosts ?? 0).toLocaleString("en-US")}</p></div>
        <div className="rounded-xl bg-hall-box p-3"><p className="text-xs text-on-media/70">حالة الوكالة</p><p className="mt-1 font-bold text-gold">{agency.status}</p></div>
      </div>
      {agency.description ? <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-hall-box px-3 py-2 text-sm leading-6">{agency.description}</p> : null}
      {agency.contact_phone ? <p className="mt-2 rounded-xl bg-hall-box px-3 py-2 text-sm" dir="ltr">التواصل: {agency.contact_phone}</p> : null}
      {agency.contact_url ? <a href={agency.contact_url} target="_blank" rel="noreferrer" className="mt-2 block break-all rounded-xl bg-hall-box px-3 py-2 text-sm text-gold" dir="ltr">{agency.contact_url}</a> : null}
      {agency.join_requirements ? <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-hall-box px-3 py-2 text-sm leading-6">شروط الانضمام: {agency.join_requirements}</p> : null}
      {agency.announcement ? <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-hall-box px-3 py-2 text-sm leading-6">{agency.announcement}</p> : null}
      {agency.announcement ? <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-hall-box px-3 py-2 text-sm leading-6">{agency.announcement}</p> : null}
    </HallPanel>
  );
}

function PeriodTabs({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="group" aria-label="الفترة">
      {[1, 7, 30].map((d) => (
        <button
          key={d}
          type="button"
          aria-pressed={d === days}
          onClick={() => onChange(d)}
          className={`h-9 rounded-full text-sm font-bold ${d === days ? "btn-gold" : "bg-hall-panel text-on-media/80 ring-1 ring-gold/40"}`}
        >
          {d === 1 ? "24 ساعة" : `${d} يومًا`}
        </button>
      ))}
    </div>
  );
}

function Stats({ items }: { items: { label: string; value: string | number; icon: string }[] }) {
  return (
    <dl className="grid grid-cols-3 gap-2">
      {items.map((s) => (
        <div key={s.label} className="flex flex-col-reverse items-center rounded-2xl bg-hall-panel px-1 py-2.5 ring-1 ring-gold/40">
          <dt className="text-center text-xs text-on-media/75">{s.label}</dt>
          <dd className="max-w-full truncate text-xl font-bold text-gold">{s.value}</dd>
          <img src={s.icon} alt="" className="size-10 object-contain" />
        </div>
      ))}
    </dl>
  );
}

function Owner({ userId, agency, events, eventsLoading, banners, bannersLoading }: { userId: string; agency: Agency; events: Awaited<ReturnType<typeof fetchPublishedAgencyEvents>>; eventsLoading: boolean; banners: Awaited<ReturnType<typeof fetchPublishedAgencyBanners>>; bannersLoading: boolean }) {
  const queryClient = useQueryClient();
  const [days, setDays] = useState(7);
  const [statsOpen, setStatsOpen] = useState(false);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [hostsOpen, setHostsOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [remove, setRemove] = useState<{ id: string; name: string } | null>(null);
  const hosts = useQuery({ queryKey: keys.agencyHosts(agency.id, days), queryFn: () => fetchAgencyHosts(agency.id, days) });
  const requests = useQuery({ queryKey: keys.agencyRequests(agency.id), queryFn: () => fetchAgencyRequests(agency.id), refetchInterval: 30_000 });
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.agencies });

  const answer = useMutation({
    mutationFn: (v: { id: string; accept: boolean }) => (v.accept ? acceptAgencyHost(v.id, agency.id) : removeAgencyRequest(v.id, agency.id)),
    onSuccess: (_d, v) => toast(v.accept ? "تمت إضافة المضيف" : "تم رفض الطلب"),
    onError: failed,
    onSettled: refresh,
  });
  const kick = useMutation({ mutationFn: removeAgencyHost, onSuccess: () => toast("تم إخراج المضيف"), onError: failed, onSettled: refresh });

  const list = hosts.data ?? [];
  const now = Date.now();
  const fresh = list.filter((h) => now - new Date(h.joined_at).getTime() < days * 86_400_000).length;
  const total = (key: "gift_received_points" | "mic_seconds") => list.reduce((sum, h) => sum + Number(h[key]), 0);
  const waiting = requests.data ?? [];

  return (
    <>
      <AgencyCard agency={agency} />
      <AgencyPublishedContent events={events} eventsLoading={eventsLoading} banners={banners} bannersLoading={bannersLoading} />
      <button type="button" onClick={() => setEditing(true)} className="btn-gold flex h-11 w-full items-center justify-center gap-2 rounded-full text-base">
        <img src={icon3d.pen} alt="" className="size-7 object-contain" />
        تعديل اسم وصورة الوكالة
      </button>

      <div className="overflow-hidden rounded-2xl bg-hall-panel ring-1 ring-gold/40">
        <button
          type="button"
          aria-expanded={statsOpen}
          onClick={() => setStatsOpen((open) => !open)}
          className="flex h-11 w-full items-center justify-between px-4 text-sm font-bold text-on-media"
        >
          <span>الإحصائيات</span>
          <span aria-hidden="true">{statsOpen ? "−" : "+"}</span>
        </button>
        {statsOpen ? (
          <div className="border-t border-gold/25 px-3 pb-3 pt-3">
            <PeriodTabs days={days} onChange={setDays} />
            <div className="mt-3">
              <Stats
                items={[
                  { label: "المضيفون", value: list.length, icon: icon3d.host },
                  { label: "مضيفون جدد", value: fresh, icon: icon3d.fans },
                  { label: "طلبات الانضمام", value: waiting.length, icon: icon3d.announce },
                  { label: "نقاط الهدايا", value: total("gift_received_points"), icon: icon3d.photo },
                  { label: "ثواني المايك", value: total("mic_seconds"), icon: icon3d.relation },
                  { label: "الأكثر نشاطًا", value: list[0] && Number(list[0].gift_received_points) + Number(list[0].mic_seconds) > 0 ? list[0].display_name : "—", icon: icon3d.trophy },
                ]}
              />
            </div>
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl bg-hall-panel ring-1 ring-gold/40">
        <button
          type="button"
          aria-expanded={requestsOpen}
          onClick={() => setRequestsOpen((open) => !open)}
          className="flex h-11 w-full items-center justify-between px-4 text-sm font-bold text-on-media"
        >
          <span>طلبات الانضمام ({waiting.length})</span><span aria-hidden="true">{requestsOpen ? "−" : "+"}</span>
        </button>
        {requestsOpen ? (
          <div className="border-t border-gold/25 px-3 pb-3 pt-3">
            {waiting.length === 0 ? (
              <p className="text-sm text-on-media/75">لا توجد طلبات. شارك ID الوكالة مع المضيفين.</p>
            ) : (
              <ul className="space-y-2.5">
                {waiting.map((r) => (
                  <li key={r.user_id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5">
                    <img src={r.requester?.avatar_url ?? mask} alt="" referrerPolicy="no-referrer" className="size-10 rounded-full object-cover ring-2 ring-gold" />
                    <Link to="/profile/$userId" params={{ userId: r.user_id }} className="min-w-0">
                      <span className="block truncate text-sm font-bold">{r.requester?.display_name ?? "مستخدم"}</span>
                      <span className="block text-xs text-on-media/70">UID:{r.requester?.public_id}</span>
                    </Link>
                    <span className="flex gap-1.5">
                      <button type="button" disabled={answer.isPending} onClick={() => answer.mutate({ id: r.user_id, accept: true })} className="btn-gold h-8 rounded-full px-3 text-sm">
                        قبول
                      </button>
                      <button type="button" disabled={answer.isPending} onClick={() => answer.mutate({ id: r.user_id, accept: false })} className="h-8 rounded-full border border-on-media/50 px-3 text-sm">
                        رفض
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl bg-hall-panel ring-1 ring-gold/40">
        <button
          type="button"
          aria-expanded={hostsOpen}
          onClick={() => setHostsOpen((open) => !open)}
          className="flex h-11 w-full items-center justify-between px-4 text-sm font-bold text-on-media"
        >
          <span>إحصاء المضيفين ({list.length})</span><span aria-hidden="true">{hostsOpen ? "−" : "+"}</span>
        </button>
        {hostsOpen ? (
          <div className="border-t border-gold/25 px-3 pb-3 pt-3">
            {hosts.isPending ? (
              loadingText
            ) : hosts.isError ? (
              <p role="alert" className="text-sm">تعذّر التحميل، أعد المحاولة لاحقًا.</p>
            ) : list.length === 0 ? (
              <p className="text-sm text-on-media/75">لا يوجد مضيفون بعد.</p>
            ) : (
              <ol className="divide-y divide-gold/25">
                {list.map((h, i) => (
                  <li key={h.user_id} className="grid grid-cols-[1.25rem_auto_minmax(0,1fr)_auto] items-center gap-2.5 py-2.5">
                    <span className="text-center font-bold text-gold">{i + 1}</span>
                    <img src={h.avatar_url ?? mask} alt="" referrerPolicy="no-referrer" className="size-11 rounded-full object-cover ring-2 ring-gold" />
                    <div className="min-w-0">
                      <Link to="/profile/$userId" params={{ userId: h.user_id }} className="block truncate text-sm font-bold">
                        {h.display_name}
                      </Link>
                      <p className="truncate text-xs text-on-media/70">
                        UID:{h.public_id} · انضم {date(h.joined_at)}
                      </p>
                      <p className="text-xs text-gold">
                        نقاط الهدايا {h.gift_received_points} · الميكروفون {h.mic_seconds} ث
                      </p>
                    </div>
                    <span className="flex">
                      <Link to="/messages/$userId" params={{ userId: h.user_id }} aria-label={`مراسلة ${h.display_name}`} className="grid size-9 place-items-center">
                        <MessageCircle className="size-5" />
                      </Link>
                      <button type="button" onClick={() => setRemove({ id: h.user_id, name: h.display_name })} aria-label={`إخراج ${h.display_name}`} className="grid size-9 place-items-center">
                        <UserMinus className="size-5" />
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ) : null}
      </div>

      <EditAgency key={`${agency.name}|${agency.announcement}`} open={editing} onOpenChange={setEditing} userId={userId} agency={agency} />
      <ConfirmCard
        open={remove !== null}
        onOpenChange={(o) => (o ? null : setRemove(null))}
        message={<>هل تؤكد إخراج «{remove?.name}» من الوكالة؟</>}
        note="يمكنه الانضمام إلى وكالة أخرى ابتداءً من اليوم التالي."
        confirmLabel="تاكيد الإخراج"
        onConfirm={() => (remove ? kick.mutate(remove.id) : null)}
      />
    </>
  );
}

function EditAgency({ open, onOpenChange, userId, agency }: { open: boolean; onOpenChange: (o: boolean) => void; userId: string; agency: Agency }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(agency.name);
  const [announcement, setAnnouncement] = useState(agency.announcement);
  const [logo, setLogo] = useState<File | null>(null);
  const save = useMutation({
    mutationFn: () => updateAgency(userId, agency.id, { name, announcement, logo }),
    onSuccess: async () => {
      toast("تم حفظ بيانات الوكالة");
      setLogo(null);
      onOpenChange(false);
      await queryClient.invalidateQueries({ queryKey: keys.agencies });
    },
    onError: failed,
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim() && !save.isPending) save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] max-w-none rounded-3xl border-2 border-gold bg-hall-panel p-4 text-on-media">
        <DialogTitle className="text-center text-lg text-gold">تعديل الوكالة</DialogTitle>
        <DialogDescription className="sr-only">اسم الوكالة وصورتها وإعلانها</DialogDescription>
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm">
            اسم الوكالة
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required className={`mt-1 ${hallInput}`} />
          </label>
          <label className="block text-sm">
            صورة الوكالة
            <input type="file" accept="image/*" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-sm" />
          </label>
          <label className="block text-sm">
            إعلان الوكالة
            <textarea value={announcement} onChange={(e) => setAnnouncement(e.target.value)} maxLength={300} rows={3} className={`mt-1 ${hallInput} h-auto! py-2`} />
          </label>
          <button type="submit" disabled={!name.trim() || save.isPending} className="btn-gold h-11 w-full rounded-full text-base disabled:opacity-60">
            {save.isPending ? "جارٍ الحفظ…" : "حفظ"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Host({ userId, agency, joinedAt, events, eventsLoading, banners, bannersLoading }: { userId: string; agency: Agency; joinedAt: string; events: Awaited<ReturnType<typeof fetchPublishedAgencyEvents>>; eventsLoading: boolean; banners: Awaited<ReturnType<typeof fetchPublishedAgencyBanners>>; bannersLoading: boolean }) {
  const queryClient = useQueryClient();
  const [days, setDays] = useState(7);
  const [leaving, setLeaving] = useState(false);
  const hosts = useQuery({ queryKey: keys.agencyHosts(agency.id, days), queryFn: () => fetchAgencyHosts(agency.id, days) });
  const me = hosts.data?.find((h) => h.user_id === userId);
  const leave = useMutation({
    mutationFn: () => removeAgencyHost(userId),
    onSuccess: () => toast("خرجت من الوكالة"),
    onError: failed,
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.agencies }),
  });

  return (
    <>
      <AgencyCard agency={agency} />
      <AgencyPublishedContent events={events} eventsLoading={eventsLoading} banners={banners} bannersLoading={bannersLoading} />
      <p className="text-center text-sm text-on-media/80">أنت مضيف في هذه الوكالة منذ {date(joinedAt)}</p>
      <PeriodTabs days={days} onChange={setDays} />
      <Stats
        items={[
          { label: "نقاط الهدايا", value: me?.gift_received_points ?? 0, icon: icon3d.photo },
          { label: "ثواني المايك", value: me?.mic_seconds ?? 0, icon: icon3d.relation },
          { label: "مضيفو الوكالة", value: agency.hosts, icon: icon3d.host },
        ]}
      />
      <Link to="/messages/$userId" params={{ userId: agency.owner_id }} className="btn-gold flex h-11 items-center justify-center gap-2 rounded-full text-base">
        <MessageCircle className="size-5" />
        مراسلة الوكيل
      </Link>
      <button type="button" onClick={() => setLeaving(true)} className="h-11 w-full rounded-full border border-on-media/50 text-base">
        الخروج من الوكالة
      </button>
      <ConfirmCard
        open={leaving}
        onOpenChange={setLeaving}
        message="هل تؤكد الخروج من الوكالة؟"
        note="يمكنك الانضمام إلى وكالة أخرى ابتداءً من اليوم التالي لخروجك."
        confirmLabel="تاكيد الخروج"
        onConfirm={() => leave.mutate()}
      />
    </>
  );
}
