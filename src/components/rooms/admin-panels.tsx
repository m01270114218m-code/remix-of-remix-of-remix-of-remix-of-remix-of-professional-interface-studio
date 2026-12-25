import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import coin from "@/assets/coin.webp";
import mask from "@/assets/mask.webp";
import { Input } from "@/components/ui/input";
import {
  activateAgency,
  addEvent,
  deleteAgency,
  deleteEvent,
  fetchAgencies,
  fetchAllAgents,
  fetchEvents,
  fundAgent,
  keys,
  setAgencyStatus,
  setAgent,
} from "@/lib/rooms-data";
import { FamilyLogo, UserDisplayName } from "./bits";
import { ConfirmCard } from "./confirm-card";
import { EVENT_ART, eventArt, type EventArt } from "./event-art";

const primary = "h-10 rounded-full bg-teal px-4 text-sm font-bold text-on-media disabled:opacity-50";
const secondary = "h-8 rounded-full border border-teal px-3 text-sm text-teal disabled:opacity-50";
const card = "rounded-2xl bg-page p-3";
const note = (text: string) => <p className="py-8 text-center text-sm text-ink-soft">{text}</p>;

/** The database's own words for the failures a manager can fix. */
function explain(error: Error) {
  if (error.message.includes("unknown account")) return toast.error("لا يوجد حساب بهذا المعرّف");
  if (error.message.includes("host in another agency")) return toast.error("هذا الحساب مضيف في وكالة أخرى، يجب خروجه أولًا");
  return toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى");
}

const wholeNumber = (text: string) => {
  const value = Number(text.trim());
  return Number.isInteger(value) && value > 0 ? value : null;
};

export function AdminAgencies() {
  const queryClient = useQueryClient();
  const [uid, setUid] = useState("");
  const [name, setName] = useState("");
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  const list = useQuery({ queryKey: keys.agencies, queryFn: fetchAgencies });
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.agencies });

  const activate = useMutation({
    mutationFn: (v: { uid: number; name: string }) => activateAgency(v.uid, v.name),
    onSuccess: (who) => {
      toast(`تم تفعيل الوكالة لـ ${who}`);
      setUid("");
      setName("");
    },
    onError: explain,
    onSettled: refresh,
  });
  const status = useMutation({ mutationFn: (v: { id: string; status: "approved" | "rejected" }) => setAgencyStatus(v.id, v.status), onError: explain, onSettled: refresh });
  const remove = useMutation({ mutationFn: deleteAgency, onSuccess: () => toast("تم حذف الوكالة"), onError: explain, onSettled: refresh });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const id = wholeNumber(uid);
    if (!id) return toast("أدخل معرّف المستخدم UID");
    return activate.mutate({ uid: id, name });
  };

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className={`${card} space-y-2`}>
        <h2 className="font-bold">تفعيل وكالة لمستخدم</h2>
        <Input value={uid} onChange={(e) => setUid(e.target.value)} inputMode="numeric" placeholder="معرّف المستخدم UID" aria-label="معرّف صاحب الوكالة" className="bg-surface" />
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="اسم الوكالة (اختياري)" aria-label="اسم الوكالة" className="bg-surface" />
        <button type="submit" disabled={activate.isPending} className={`${primary} w-full`}>
          تفعيل الوكالة
        </button>
      </form>
      {list.isPending ? note("جارٍ التحميل…") : list.isError ? note("تعذّر التحميل") : list.data.length === 0 ? note("لا توجد وكالات بعد") : null}
      <ul className="space-y-2">
        {(list.data ?? []).map((a) => (
          <li key={a.id} className={card}>
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
              <FamilyLogo url={a.logo_url} name={a.name} className="size-12 rounded-xl text-xl" />
              <div className="min-w-0">
                <p className="truncate font-bold">{a.name}</p>
                <p className="truncate text-xs text-ink-soft">
                  ID:{a.public_id} · UID:{a.owner?.public_id} <UserDisplayName name={a.owner?.display_name ?? "مستخدم"} className="inline text-xs" /> · {a.hosts} مضيف
                </p>
              </div>
              <button type="button" onClick={() => setTarget({ id: a.id, name: a.name })} aria-label={`حذف وكالة ${a.name}`} className="grid size-9 place-items-center text-destructive">
                <Trash2 className="size-[18px]" />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className={`text-sm font-bold ${a.status === "approved" ? "text-teal" : "text-destructive"}`}>{a.status === "approved" ? "مفعّلة" : "موقوفة"}</span>
              <button
                type="button"
                disabled={status.isPending}
                onClick={() => status.mutate({ id: a.id, status: a.status === "approved" ? "rejected" : "approved" })}
                className={secondary}
              >
                {a.status === "approved" ? "إيقاف" : "تفعيل"}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <ConfirmCard
        open={target !== null}
        onOpenChange={(o) => (o ? null : setTarget(null))}
        message={<>هل تؤكد حذف وكالة «{target?.name}»؟</>}
        note="يخرج جميع مضيفيها، ولا يمكن استرجاعها."
        confirmLabel="تاكيد الحذف"
        onConfirm={() => (target ? remove.mutate(target.id) : null)}
      />
    </div>
  );
}

export function AdminAgents() {
  const queryClient = useQueryClient();
  const [uid, setUid] = useState("");
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const list = useQuery({ queryKey: keys.agents, queryFn: fetchAllAgents });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["agents"] });

  const toggle = useMutation({
    mutationFn: (v: { uid: number; active: boolean }) => setAgent(v.uid, v.active),
    onSuccess: (who, v) => {
      toast(v.active ? `تم تفعيل ${who} وكيل شحن` : `تم إيقاف ${who}`);
      setUid("");
    },
    onError: explain,
    onSettled: refresh,
  });
  const fund = useMutation({
    mutationFn: (v: { id: string; coins: number }) => fundAgent(v.id, v.coins),
    onSuccess: (_d, v) => {
      toast("تمت إضافة الرصيد");
      setAmounts((cur) => ({ ...cur, [v.id]: "" }));
    },
    onError: explain,
    onSettled: refresh,
  });

  return (
    <div className="space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const id = wholeNumber(uid);
          if (!id) return toast("أدخل معرّف المستخدم UID");
          return toggle.mutate({ uid: id, active: true });
        }}
        className={`${card} space-y-2`}
      >
        <h2 className="font-bold">تفعيل وكيل شحن</h2>
        <Input value={uid} onChange={(e) => setUid(e.target.value)} inputMode="numeric" placeholder="معرّف المستخدم UID" aria-label="معرّف وكيل الشحن" className="bg-surface" />
        <button type="submit" disabled={toggle.isPending} className={`${primary} w-full`}>
          تفعيل الوكيل
        </button>
      </form>
      {list.isPending ? note("جارٍ التحميل…") : list.isError ? note("تعذّر التحميل") : list.data.length === 0 ? note("لا يوجد وكلاء شحن بعد") : null}
      <ul className="space-y-2">
        {(list.data ?? []).map((a) => (
          <li key={a.user_id} className={card}>
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
              <img src={a.profile?.avatar_url ?? mask} alt="" referrerPolicy="no-referrer" className="size-10 rounded-full object-cover" />
              <Link to="/profile/$userId" params={{ userId: a.user_id }} className="min-w-0">
                <UserDisplayName name={a.profile?.display_name ?? "مستخدم"} className="text-start" />
                <span className="block truncate text-xs text-ink-soft">
                  UID:{a.profile?.public_id} {a.contact}
                </span>
              </Link>
              <span className="flex items-center gap-1 font-bold text-gold-deep">
                <img src={coin} alt="" className="size-4 object-contain" />
                {a.balance}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
              <Input
                value={amounts[a.user_id] ?? ""}
                onChange={(e) => setAmounts((cur) => ({ ...cur, [a.user_id]: e.target.value }))}
                inputMode="numeric"
                placeholder="رصيد يضاف"
                aria-label={`رصيد يضاف إلى ${a.profile?.display_name ?? "الوكيل"}`}
                className="h-8 bg-surface"
              />
              <button
                type="button"
                disabled={fund.isPending}
                onClick={() => {
                  const coins = wholeNumber(amounts[a.user_id] ?? "");
                  if (!coins) return toast("أدخل عدد العملات");
                  return fund.mutate({ id: a.user_id, coins });
                }}
                className={secondary}
              >
                إضافة
              </button>
              <button
                type="button"
                disabled={toggle.isPending || !a.profile}
                onClick={() => (a.profile ? toggle.mutate({ uid: a.profile.public_id, active: !a.active }) : null)}
                className={secondary}
              >
                {a.active ? "إيقاف" : "تفعيل"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AdminEvents() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [art, setArt] = useState<EventArt>("winter");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const list = useQuery({ queryKey: keys.events, queryFn: fetchEvents });
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.events });
  const add = useMutation({
    mutationFn: () => addEvent({ title: title.trim(), art, starts_on: from, ends_on: to }),
    onSuccess: () => {
      toast("تم نشر الفعالية");
      setTitle("");
    },
    onError: explain,
    onSettled: refresh,
  });
  const remove = useMutation({ mutationFn: deleteEvent, onError: explain, onSettled: refresh });

  return (
    <div className="space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || !from || !to || to < from) return toast("أكمل العنوان وتاريخي البداية والنهاية");
          return add.mutate();
        }}
        className={`${card} space-y-2`}
      >
        <h2 className="font-bold">إضافة فعالية</h2>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="عنوان الفعالية" aria-label="عنوان الفعالية" className="bg-surface" />
        <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="صورة الفعالية">
          {(Object.keys(EVENT_ART) as EventArt[]).map((key) => (
            <button key={key} type="button" aria-pressed={art === key} aria-label={EVENT_ART[key].label} onClick={() => setArt(key)} className={`overflow-hidden rounded-lg ${art === key ? "ring-2 ring-teal" : "opacity-70"}`}>
              <img src={EVENT_ART[key].src} alt="" className="aspect-[16/9] w-full object-cover" />
            </button>
          ))}
        </div>
        <label className="block text-sm">
          من
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 bg-surface" />
        </label>
        <label className="block text-sm">
          إلى
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 bg-surface" />
        </label>
        <button type="submit" disabled={add.isPending} className={`${primary} w-full`}>
          نشر الفعالية
        </button>
      </form>
      {list.isPending ? note("جارٍ التحميل…") : list.isError ? note("تعذّر التحميل") : list.data.length === 0 ? note("لا توجد فعاليات") : null}
      <ul className="space-y-2">
        {(list.data ?? []).map((ev) => (
          <li key={ev.id} className={`${card} grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3`}>
            <img src={eventArt(ev.art)} alt="" className="h-10 w-20 rounded-md object-cover" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{ev.title}</p>
              <p className="truncate text-xs text-ink-soft">
                <span dir="ltr">
                  {ev.starts_on} ~ {ev.ends_on}
                </span>
              </p>
            </div>
            <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(ev.id)} aria-label={`حذف فعالية ${ev.title}`} className="grid size-9 place-items-center text-destructive">
              <Trash2 className="size-[18px]" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
