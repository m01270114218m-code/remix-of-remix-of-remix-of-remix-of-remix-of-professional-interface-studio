import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useGoBack } from "@/hooks/use-back";

import mask from "@/assets/mask.webp";
import { FamilyLogo } from "@/components/rooms/bits";
import { SignInGate } from "@/components/rooms/settings-screen";
import { ConfirmCard } from "@/components/rooms/confirm-card";
import { screenHead } from "@/lib/head";
import {
  FAMILY_ANNOUNCEMENT_MAX,
  FAMILY_BADGE_MAX,
  FAMILY_MAX_MEMBERS,
  FAMILY_NAME_MAX,
  FAMILY_RENAME_WAIT_MS,
  FAMILY_STATEMENT_MAX,
  addFamilyMember,
  canCreateFamily,
  canRenameFamily,
  deleteFamily,
  fetchFamily,
  fetchFamilyRequests,
  fetchFamilyStats,
  keys,
  removeFamilyMember,
  removeFamilyRequest,
  updateFamily,
} from "@/lib/rooms-data";

export const Route = createFileRoute("/family/$familyId_/settings")({
  head: () => screenHead("إعدادات العائلة", "صاحب العائلة يعدّل الشعار والاسم والإعلان ويدير الطلبات والأعضاء."),
  component: FamilySettings,
});

type Family = NonNullable<Awaited<ReturnType<typeof fetchFamily>>>;
type Person = { id: string; name: string; avatar: string | null; publicId: number | null };

function FamilySettings() {
  const goBack = useGoBack();
  const { familyId } = Route.useParams();
  return (
    <div className="min-h-dvh bg-stage">
      <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-page pb-10 font-sans text-ink">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <Link to="/family/$familyId" params={{ familyId }} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center justify-self-start">
            <ChevronRight className="size-7" strokeWidth={2.6} />
          </Link>
          <h1 className="text-[17px] font-bold">إعدادات العائلة</h1>
          <span />
        </header>
        <div className="mt-5">
          <SignInGate>{(userId) => <Owner familyId={familyId} userId={userId} />}</SignInGate>
        </div>
      </main>
    </div>
  );
}

function Owner({ familyId, userId }: { familyId: string; userId: string }) {
  const family = useQuery({ queryKey: keys.family(familyId), queryFn: () => fetchFamily(familyId) });
  if (family.isPending) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (family.isError)
    return (
      <p role="alert" className="py-10 text-center text-sm text-destructive">
        تعذّر تحميل العائلة، أعد المحاولة لاحقًا.
      </p>
    );
  if (!family.data || family.data.owner_id !== userId)
    return (
      <div className="bg-surface px-4 py-8 text-center">
        <p className="text-[15px] text-ink-soft">هذه الصفحة لصاحب العائلة فقط</p>
        <Link to="/family" search={{}} className="btn-gold mx-auto mt-4 grid h-11 w-48 place-items-center rounded-full text-base">
          العائلات
        </Link>
      </div>
    );
  return <Manage key={family.data.id} family={family.data} />;
}

function PersonLink({ person }: { person: Person }) {
  return (
    <Link to="/profile/$userId" params={{ userId: person.id }} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
      <img src={person.avatar ?? mask} alt="" referrerPolicy="no-referrer" loading="lazy" className="size-11 rounded-full object-cover" />
      <span className="min-w-0">
        <span className="block truncate text-[15px]">{person.name}</span>
        {person.publicId !== null ? (
          <span className="block text-end text-xs text-ink-soft" dir="ltr">
            UID:{person.publicId}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

const small = "grid h-8 place-items-center rounded-full px-3 text-sm disabled:opacity-50";
const field = "mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-chip-border py-2";
const input = "min-w-0 bg-transparent text-[15px] outline-hidden placeholder:text-ink-soft/50 disabled:text-ink-soft";
const count = "text-xs text-ink-soft/60";
const card = "bg-surface px-4 py-4";

function Manage({ family: f }: { family: Family }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState(f.name);
  const [badge, setBadge] = useState(f.badge);
  const [statement, setStatement] = useState(f.statement);
  const [announcement, setAnnouncement] = useState(f.announcement);
  const [approval, setApproval] = useState(f.approval_required);
  const [logo, setLogo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!logo) return setPreview(null);
    const url = URL.createObjectURL(logo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logo]);

  const requests = useQuery({ queryKey: keys.familyRequests(f.id), queryFn: () => fetchFamilyRequests(f.id) });
  const stats = useQuery({ queryKey: keys.familyStats(f.id), queryFn: () => fetchFamilyStats(f.id) });
  const rows = stats.data ?? [];
  const nameOf = (id: string) => f.members.find((m) => m.id === id)?.name ?? "مستخدم";
  const totals = [
    { label: "الأعضاء", value: f.members.length },
    { label: "اللحظات", value: rows.reduce((sum, r) => sum + r.moments, 0) },
    { label: "الإعجابات", value: rows.reduce((sum, r) => sum + r.likes, 0) },
  ];

  // This screen only renders in the browser, after the owner's session is known.
  const now = Date.now();
  const nameOpen = canRenameFamily(f.name_changed_at, now);
  const badgeOpen = canRenameFamily(f.badge_changed_at, now);
  const lockNote = (changedAt: string | null, open: boolean) =>
    open || !changedAt
      ? "لا يمكن تعديله إلا مرة واحدة في كل شهر"
      : `يمكن تعديله مرة أخرى في ${new Date(new Date(changedAt).getTime() + FAMILY_RENAME_WAIT_MS).toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" })}`;

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.families });

  const save = useMutation({
    mutationFn: () => updateFamily(f, { name, badge, statement, announcement, approvalRequired: approval, logo }),
    onSuccess: async () => {
      setLogo(null);
      toast("تم حفظ إعدادات العائلة");
      await refresh();
    },
    onError: () => toast.error("تعذّر الحفظ، حاول مرة أخرى"),
  });

  const manage = useMutation({
    mutationFn: async (job: { run: () => Promise<void>; done: string; leave?: boolean }) => {
      await job.run();
      return job;
    },
    onSuccess: async (job) => {
      toast(job.done);
      await refresh();
      if (job.leave) await navigate({ to: "/family", search: {}, replace: true });
    },
    onError: () => toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى"),
  });

  const valid = canCreateFamily(name, badge);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid && !save.isPending) save.mutate();
  };

  return (
    <div className="space-y-1.5">
      <form onSubmit={submit} className={card}>
        <label className="mx-auto flex w-fit cursor-pointer flex-col items-center gap-2">
          <span className="relative block">
            {preview ? <img src={preview} alt="" className="size-24 rounded-lg object-cover" /> : <FamilyLogo url={f.logo_url} name={f.name} className="size-24 rounded-lg text-4xl" />}
            <span className="absolute -bottom-1.5 -end-1.5 grid size-7 place-items-center rounded-full bg-teal text-on-media shadow">
              <Camera className="size-4" />
            </span>
          </span>
          <span className="text-sm text-ink-soft/70">تغيير شعار العائلة</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="تغيير شعار العائلة"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) setLogo(file);
            }}
          />
        </label>

        <label className="mt-5 block">
          <span className="text-base font-bold">اسم العائلة</span>
          <span className={field}>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={FAMILY_NAME_MAX} disabled={!nameOpen} className={input} />
            <span className={count} dir="ltr" aria-hidden="true">
              {name.length}/{FAMILY_NAME_MAX}
            </span>
          </span>
        </label>
        <p className="mt-1.5 text-xs text-destructive">{lockNote(f.name_changed_at, nameOpen)}</p>

        <label className="mt-5 block">
          <span className="text-base font-bold">ملصق العائلة</span>
          <span className={field}>
            <input value={badge} onChange={(e) => setBadge(e.target.value)} maxLength={FAMILY_BADGE_MAX} disabled={!badgeOpen} className={input} />
            <span className={count} dir="ltr" aria-hidden="true">
              {badge.length}/{FAMILY_BADGE_MAX}
            </span>
          </span>
        </label>
        <p className="mt-1.5 text-xs text-destructive">{lockNote(f.badge_changed_at, badgeOpen)}</p>

        <label className="mt-5 block">
          <span className="text-base font-bold">بيان العائلة</span>
          <span className={field}>
            <input value={statement} onChange={(e) => setStatement(e.target.value)} maxLength={FAMILY_STATEMENT_MAX} placeholder="سطر قصير يظهر تحت اسم العائلة" className={input} />
            <span className={count} dir="ltr" aria-hidden="true">
              {statement.length}/{FAMILY_STATEMENT_MAX}
            </span>
          </span>
        </label>

        <label className="mt-5 block">
          <span className="text-base font-bold">إعلان العائلة</span>
          <textarea
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
            maxLength={FAMILY_ANNOUNCEMENT_MAX}
            rows={4}
            placeholder="اكتب إعلانًا يراه كل من يفتح صفحة العائلة"
            className="mt-2 block w-full resize-none rounded-lg bg-page p-3 text-[15px] leading-6 outline-hidden placeholder:text-ink-soft/50"
          />
          <span className={`block text-end ${count}`} dir="ltr" aria-hidden="true">
            {announcement.length}/{FAMILY_ANNOUNCEMENT_MAX}
          </span>
        </label>

        <fieldset className="mt-4">
          <legend className="text-base font-bold">إعدادات الانضمام</legend>
          {[
            { value: true, label: "الموافقة مطلوبة للانضمام إلى العائلة" },
            { value: false, label: "لا توجد موافقة مطلوبة ، انضم إلى العائلة مباشرة" },
          ].map((o) => (
            <label key={o.label} className="mt-3 grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm text-ink-soft">
              {o.label}
              <input type="radio" name="approval" checked={approval === o.value} onChange={() => setApproval(o.value)} className="size-5 accent-teal" />
            </label>
          ))}
        </fieldset>

        <button type="submit" disabled={!valid || save.isPending} className="mt-6 h-12 w-full rounded-full bg-teal text-base text-on-media disabled:opacity-50">
          {save.isPending ? "جارٍ الحفظ…" : "حفظ"}
        </button>
      </form>

      <section id="stats" className={`scroll-mt-4 ${card}`}>
        <h2 className="text-base font-bold">إحصائيات الأعضاء</h2>
        <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
          {totals.map((t) => (
            <div key={t.label} className="flex flex-col-reverse rounded-lg bg-page py-2.5">
              <dt className="text-xs text-ink-soft">{t.label}</dt>
              <dd className="text-xl font-bold text-teal">{t.value}</dd>
            </div>
          ))}
        </dl>
        {stats.isPending ? (
          <p className="mt-3 text-sm text-ink-soft">جارٍ التحميل…</p>
        ) : stats.isError ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            تعذّر تحميل الإحصائيات، أعد المحاولة لاحقًا.
          </p>
        ) : (
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-xs text-ink-soft">
                <th scope="col" className="pb-1.5 text-start font-normal">
                  العضو
                </th>
                <th scope="col" className="whitespace-nowrap px-2 pb-1.5 font-normal">
                  انضم في
                </th>
                <th scope="col" className="whitespace-nowrap px-2 pb-1.5 font-normal">
                  اللحظات
                </th>
                <th scope="col" className="whitespace-nowrap px-2 pb-1.5 font-normal">
                  الإعجابات
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-page">
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row" className="max-w-0 w-full truncate py-2 text-start font-normal">
                    {nameOf(r.id)}
                  </th>
                  <td className="whitespace-nowrap px-2 py-2 text-center text-xs text-ink-soft">{new Date(r.joinedAt).toLocaleDateString("ar-EG", { day: "numeric", month: "short", year: "numeric" })}</td>
                  <td className="px-3 py-2 text-center">{r.moments}</td>
                  <td className="px-3 py-2 text-center">{r.likes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section id="requests" className={`scroll-mt-4 ${card}`}>
        <h2 className="text-base font-bold">طلبات الانضمام</h2>
        {requests.data && requests.data.length > 0 ? (
          <ul className="mt-2 space-y-2">
            {requests.data.map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg bg-page p-2.5">
                <PersonLink person={r} />
                <button
                  type="button"
                  disabled={manage.isPending}
                  onClick={() => manage.mutate({ run: () => addFamilyMember(f.id, r.id), done: "تم قبول الطلب" })}
                  aria-label={`قبول ${r.name}`}
                  className={`${small} bg-teal text-on-media`}
                >
                  قبول
                </button>
                <button
                  type="button"
                  disabled={manage.isPending}
                  onClick={() => manage.mutate({ run: () => removeFamilyRequest(f.id, r.id), done: "تم رفض الطلب" })}
                  aria-label={`رفض ${r.name}`}
                  className={`${small} border border-chip-border`}
                >
                  رفض
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ink-soft">{requests.isPending ? "جارٍ التحميل…" : "لا توجد طلبات حاليا"}</p>
        )}
      </section>

      <section className={card}>
        <h2 className="flex items-center justify-between text-base font-bold">
          الأعضاء
          <span className="text-sm font-normal text-ink-soft" dir="ltr">
            {f.members.length}/{FAMILY_MAX_MEMBERS}
          </span>
        </h2>
        <ul className="mt-2 space-y-2">
          {f.members.map((m) => (
            <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-page p-2.5">
              <PersonLink person={m} />
              {m.id === f.owner_id ? (
                <span className="frame-gold rounded-full px-2.5 py-0.5 text-xs font-bold text-gold-brown">المالك</span>
              ) : (
                <button
                  type="button"
                  disabled={manage.isPending}
                  onClick={() => manage.mutate({ run: () => removeFamilyMember(f.id, m.id), done: "تمت إزالة العضو" })}
                  aria-label={`إزالة ${m.name}`}
                  className={`${small} border border-destructive text-destructive`}
                >
                  إزالة
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <button type="button" onClick={() => setConfirmDelete(true)} className="w-full bg-surface py-3.5 text-center text-[15px] text-destructive">
        حذف العائلة
      </button>

      <ConfirmCard
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        message="هل تؤكد حذف العائلة؟"
        note="سيخرج منها كل الأعضاء ولا يمكن التراجع."
        confirmLabel="تاكيد الحذف"
        onConfirm={() => manage.mutate({ run: () => deleteFamily(f.id), done: "تم حذف العائلة", leave: true })}
      />
    </div>
  );
}
