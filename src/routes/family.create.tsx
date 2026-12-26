import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import crest from "@/assets/gift-crest.webp";
import { ScreenHeader } from "@/components/rooms/screen-header";
import { SignInGate } from "@/components/rooms/settings-screen";
import { screenHead } from "@/lib/head";
import { FAMILY_BADGE_MAX, FAMILY_NAME_MAX, canCreateFamily, createFamily, fetchMyFamily, keys } from "@/lib/rooms-data";

export const Route = createFileRoute("/family/create")({
  head: () => screenHead("انشاء عائلة", "اختر شعار عائلتك واسمها وملصقها وأنشئها."),
  component: () => (
    <div className="min-h-dvh bg-stage">
      <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-surface pb-10 font-sans text-ink">
        <ScreenHeader title="انشاء" back="family" />
        <SignInGate>{(userId) => <Create userId={userId} />}</SignInGate>
      </main>
    </div>
  ),
});

const once = "لا يمكن تعديله إلا مرة واحدة في كل شهر";

function Create({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mine = useQuery({ queryKey: keys.myFamily(userId), queryFn: () => fetchMyFamily(userId) });
  const [name, setName] = useState("");
  const [badge, setBadge] = useState("");
  const [approval, setApproval] = useState(true);
  const [logo, setLogo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!logo) return setPreview(null);
    const url = URL.createObjectURL(logo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logo]);

  const create = useMutation({
    mutationFn: () => createFamily(userId, { name, badge, approvalRequired: approval, logo }),
    onSuccess: async (familyId) => {
      toast("تم إنشاء العائلة");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.families }),
        queryClient.invalidateQueries({ queryKey: keys.myFamily(userId) }),
      ]);
      await navigate({ to: "/family/$familyId", params: { familyId }, replace: true });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر إنشاء العائلة، حاول مرة أخرى"),
  });

  const valid = canCreateFamily(name, badge);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid && !create.isPending) create.mutate();
  };

  if (mine.isPending) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (mine.isError) return <div className="px-4 py-10 text-center"><p className="text-sm text-destructive">تعذّر التحقق من عضويتك الحالية، لذلك أوقفنا الإنشاء حتى لا تتكرر العائلة.</p><button type="button" onClick={() => void mine.refetch()} className="mt-4 rounded-full bg-teal px-5 py-2 text-sm text-on-media">إعادة المحاولة</button></div>;
  if (mine.data)
    return (
      <div className="px-4 py-10 text-center">
        <p className="text-[15px] text-ink-soft">أنت عضو في عائلة «{mine.data.name}». غادرها أولًا لتنشئ عائلة جديدة.</p>
        <Link to="/family/$familyId" params={{ familyId: mine.data.id }} className="mx-auto mt-4 grid h-11 w-48 place-items-center rounded-full bg-teal text-base text-on-media">
          فتح عائلتي
        </Link>
      </div>
    );

  const field = "mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-chip-border py-2";

  return (
    <form onSubmit={submit} className="px-4 pt-5">
      <label className="mx-auto flex w-fit cursor-pointer flex-col items-center gap-2">
        <span className="grid size-24 place-items-center overflow-hidden rounded-lg border border-chip-border text-ink-soft/40">
          {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <Plus className="size-8" />}
        </span>
        <span className="text-sm text-ink-soft/70">تحميل شعار العائلة</span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="تحميل شعار العائلة"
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
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={FAMILY_NAME_MAX} placeholder="شاغرة" className="min-w-0 bg-transparent text-[15px] outline-hidden placeholder:text-ink-soft/50" />
          <span className="text-xs text-ink-soft/60" dir="ltr" aria-hidden="true">
            {name.length}/{FAMILY_NAME_MAX}
          </span>
        </span>
      </label>
      <p className="mt-1.5 text-xs text-destructive">{once}</p>

      <label className="mt-5 block">
        <span className="text-base font-bold">ملصق العائلة</span>
        <span className={field}>
          <input value={badge} onChange={(e) => setBadge(e.target.value)} maxLength={FAMILY_BADGE_MAX} placeholder="شاغرة" className="min-w-0 bg-transparent text-[15px] outline-hidden placeholder:text-ink-soft/50" />
          <span className="text-xs text-ink-soft/60" dir="ltr" aria-hidden="true">
            {badge.length}/{FAMILY_BADGE_MAX}
          </span>
        </span>
      </label>
      <p className="mt-1.5 text-xs text-destructive">{once}</p>

      <h2 className="mt-6 text-base font-bold">معاينة التأثير</h2>
      <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg bg-page p-1.5">
        <span className="grid size-16 place-items-center overflow-hidden rounded-md bg-gold-light text-gold-brown">
          {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <Plus className="size-7" />}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[15px] text-ink-soft">{name.trim() || "اسم العائلة"}</span>
          <span className="frame-gold mt-1 inline-flex h-5 max-w-full items-center gap-1 rounded-full px-2 text-[11px] font-bold text-gold-brown">
            <img src={crest} alt="" className="size-4 object-contain" />
            <span className="truncate">{badge.trim() || "ملصق العائلة"}</span>
          </span>
        </span>
      </div>

      <fieldset className="mt-6">
        <legend className="text-base font-bold">إعدادات التطبيق</legend>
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

      <button type="submit" disabled={!valid || create.isPending} className="mt-7 h-12 w-full rounded-full bg-teal text-base text-on-media disabled:opacity-50">
        انشاء
      </button>
    </form>
  );
}
