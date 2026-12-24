import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, X } from "lucide-react";
import { toast } from "sonner";

import mask from "@/assets/mask.webp";
import { ScreenHeader } from "@/components/rooms/screen-header";
import { SignInGate } from "@/components/rooms/settings-screen";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { screenHead } from "@/lib/head";
import { GENDER_LABEL, asGender, fetchProfile, isValidBirthday, keys, setAvatar, updateProfile, type Gender } from "@/lib/rooms-data";

export const Route = createFileRoute("/profile/edit")({
  head: () => screenHead("تحرير الملف الشخصي", "غيّر صورتك واسمك المستعار وعيد ميلادك وتوقيعك."),
  component: () => (
    <div className="min-h-dvh bg-stage">
      <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-page pb-10 font-sans text-ink">
        <ScreenHeader title="تحرير الملف الشخصي" back="profile-info" />
        <div className="mt-5 px-2.5">
          <SignInGate>{(userId) => <Edit userId={userId} />}</SignInGate>
        </div>
      </main>
    </div>
  ),
});

type Field = "name" | "gender" | "birthday" | "bio" | "country";
const FIELD_TITLE: Record<Field, string> = { name: "تغيير الاسم المستعار", gender: "تغيير الجنس", birthday: "تغيير تاريخ الميلاد", bio: "تغيير السيرة الذاتية", country: "اختيار الدولة" };
const FIELD_LABEL: Record<Field, string> = { name: "الاسم المستعار", gender: "جنس", birthday: "عيد الميلاد", bio: "التوقيع", country: "الدولة" };
const FIELD_HINT: Record<Field, string> = {
  name: "يظهر لكل المستخدمين.",
  bio: "يظهر لكل المستخدمين.",
  birthday: "يظهر عمرك بجانب اسمك.",
  gender: "اختر بعناية: لا يمكن تغيير الجنس بعد حفظه.",
  country: "اختر علم الدولة ليظهر بجانب اسمك وفي قائمة الغرف.",
};
const NAME_MAX = 40;
const BIO_MAX = 150;
const DEFAULT_BIRTHDAY = "2000-01-01";
const ITEM = 44;
const pad = (n: number) => String(n).padStart(2, "0");
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** One spinning column of the birthday picker: the value resting in the middle row is the chosen one. */
function Wheel({ label, values, value, onChange }: { label: string; values: number[]; value: number; onChange: (v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  // Start on the saved value; afterwards the column follows the finger.
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = Math.max(0, values.indexOf(value)) * ITEM;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={label}
      tabIndex={0}
      dir="ltr"
      onScroll={(e) => {
        const next = values[Math.round(e.currentTarget.scrollTop / ITEM)];
        if (next !== undefined && next !== value) onChange(next);
      }}
      className="no-scrollbar h-[132px] snap-y snap-mandatory overflow-y-auto overscroll-contain py-[44px] outline-hidden"
    >
      {values.map((v, i) => (
        <button
          key={v}
          type="button"
          role="option"
          aria-selected={v === value}
          onClick={() => ref.current?.scrollTo({ top: i * ITEM, behavior: "smooth" })}
          className={`block h-[44px] w-full snap-center text-center text-2xl tabular-nums ${v === value ? "text-teal" : "text-teal/25"}`}
        >
          {pad(v)}
        </button>
      ))}
    </div>
  );
}

const rowClass = "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-surface px-4 py-4 text-start text-[15px]";
const chevron = <ChevronLeft className="size-5" strokeWidth={2.5} />;

function Row({ label, value, onClick }: { label: string; value: ReactNode; onClick?: () => void }) {
  const body = (
    <>
      <span className="text-ink-soft">{label}</span>
      <span className="truncate text-end">{value}</span>
      {onClick ? chevron : <span className="size-5" />}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={rowClass}>
      {body}
    </button>
  ) : (
    <div className={rowClass}>{body}</div>
  );
}

function Edit({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: keys.profile(userId), queryFn: () => fetchProfile(userId) });
  const [field, setField] = useState<Field | null>(null);
  const [draft, setDraft] = useState("");

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.profile(userId) }),
      queryClient.invalidateQueries({ queryKey: ["moments"] }),
      queryClient.invalidateQueries({ queryKey: keys.rooms }),
    ]);
  const failed = () => toast.error("تعذّر الحفظ، حاول مرة أخرى");

  const save = useMutation({
    mutationFn: (values: Parameters<typeof updateProfile>[1]) => updateProfile(userId, values),
    onSuccess: async () => {
      setField(null);
      toast("تم الحفظ");
      await refresh();
    },
    onError: failed,
  });
  const avatar = useMutation({
    mutationFn: (file: File) => setAvatar(userId, file, profile.data?.avatar_url ?? null),
    onSuccess: async () => {
      toast("تم تغيير الصورة");
      await refresh();
    },
    onError: failed,
  });

  const p = profile.data;
  if (profile.isPending) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (!p)
    return (
      <p role="alert" className="py-10 text-center text-sm text-destructive">
        تعذّر تحميل الملف الشخصي، أعد المحاولة لاحقًا.
      </p>
    );

  const gender = asGender(p.gender);
  const open = (f: Field, value: string) => {
    setDraft(value);
    setField(f);
  };

  const valid =
    field === "name" ? draft.trim().length > 0 : field === "birthday" ? isValidBirthday(draft, new Date()) : field === "gender" ? asGender(draft) !== null : field === "country" ? !!draft : true;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid || !field) return;
    if (field === "name") save.mutate({ display_name: draft.trim() });
    else if (field === "bio") save.mutate({ bio: draft.trim() });
    else if (field === "birthday") save.mutate({ birthday: draft });
    else if (field === "country") save.mutate({ country: draft });
    else {
      const chosen = asGender(draft);
      if (chosen) save.mutate({ gender: chosen });
    }
  };

  // The birthday picker keeps its three columns in one yyyy-mm-dd draft.
  const [y = 2000, m = 1, d = 1] = draft.split("-").map(Number);
  const thisYear = new Date().getFullYear();
  const years = range(thisYear - 120, thisYear);
  const days = range(1, new Date(y, m, 0).getDate());
  const setDate = (year: number, month: number, day: number) =>
    setDraft(`${year}-${pad(month)}-${pad(Math.min(day, new Date(year, month, 0).getDate()))}`);

  return (
    <div className="space-y-2.5">
      <label className={`${rowClass} ${avatar.isPending ? "opacity-60" : "cursor-pointer"}`}>
        <span className="text-ink-soft">تغيير الصورة الرمزية</span>
        <span className="justify-self-end">
          <img src={p.avatar_url ?? mask} alt="" referrerPolicy="no-referrer" className="size-14 rounded-full object-cover" />
        </span>
        {chevron}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="تغيير الصورة الرمزية"
          disabled={avatar.isPending}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) avatar.mutate(file);
          }}
        />
      </label>
      <Row label="الاسم المستعار" value={p.display_name} onClick={() => open("name", p.display_name)} />
      <Row label="الدولة" value={<span className="flex items-center gap-2"><span className="text-xl">{p.country ?? "🇪🇬"}</span>{({ "🇪🇬": "مصر", "🇾🇪": "اليمن", "🇩🇿": "الجزائر", "🇦🇪": "الإمارات", "🇯🇴": "الأردن", "🇸🇦": "السعودية", "🇮🇶": "العراق", "🇲🇦": "المغرب" } as Record<string, string>)[p.country ?? "🇪🇬"]}</span>} onClick={() => open("country", p.country ?? "🇪🇬")} />
      {/* Gender is chosen once and then stays fixed, as in the reference app. */}
      {gender ? <Row label="جنس" value={GENDER_LABEL[gender]} /> : <Row label="جنس" value="غير محدد" onClick={() => open("gender", "")} />}
      <Row label="عيد الميلاد" value={<span dir="ltr">{p.birthday ?? "غير محدد"}</span>} onClick={() => open("birthday", p.birthday ?? DEFAULT_BIRTHDAY)} />
      <Row label="التوقيع" value={p.bio || "لم تكتب توقيعك بعد"} onClick={() => open("bio", p.bio)} />

      <Sheet open={field !== null} onOpenChange={(o) => (o ? null : setField(null))}>
        <SheetContent side="bottom" className="mx-auto max-w-[480px] gap-0 rounded-t-2xl border-0 bg-surface px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-5 text-ink [&>button]:hidden">
          {field === "birthday" ? (
            <form onSubmit={submit}>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center">
                <SheetClose className="justify-self-start text-sm text-ink-soft">الغاء</SheetClose>
                <SheetTitle className="text-base font-bold">{FIELD_TITLE.birthday}</SheetTitle>
                <button type="submit" disabled={!valid || save.isPending} className="justify-self-end text-sm text-ink-soft disabled:opacity-40">
                  تأكيد
                </button>
              </div>
              <SheetDescription className="sr-only">{FIELD_HINT.birthday}</SheetDescription>
              <div className="mt-4 grid grid-cols-3">
                <Wheel label="السنة" values={years} value={y} onChange={(v) => setDate(v, m, d)} />
                <Wheel label="الشهر" values={range(1, 12)} value={m} onChange={(v) => setDate(y, v, d)} />
                <Wheel key={days.length} label="اليوم" values={days} value={d} onChange={(v) => setDate(y, m, v)} />
              </div>
            </form>
          ) : field ? (
            <form onSubmit={submit}>
              <div className="flex items-center justify-between">
                <SheetTitle className="text-base font-bold">{FIELD_TITLE[field]}</SheetTitle>
                <SheetClose aria-label="إغلاق" className="grid size-8 place-items-center text-ink-soft/50">
                  <X className="size-6" />
                </SheetClose>
              </div>
              <SheetDescription className="sr-only">{FIELD_HINT[field]}</SheetDescription>
              {field === "country" ? (
                <>
                <p className="mt-4 text-xs text-ink-soft">{FIELD_HINT.country}</p>
                <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="الدولة">
                  {[["🇪🇬", "مصر"], ["🇾🇪", "اليمن"], ["🇩🇿", "الجزائر"], ["🇦🇪", "الإمارات"], ["🇯🇴", "الأردن"], ["🇸🇦", "السعودية"], ["🇮🇶", "العراق"], ["🇲🇦", "المغرب"]].map(([flag, label]) => (
                    <button key={flag} type="button" role="radio" aria-checked={draft === flag} onClick={() => setDraft(flag)} className={`flex h-11 items-center justify-center gap-2 rounded-full border text-base ${draft === flag ? "border-teal bg-teal text-on-media" : "border-chip-border bg-surface"}`}><span>{flag}</span>{label}</button>
                  ))}
                </div>
                </>
              ) : field === "gender" ? (
                <>
                  <p className="mt-4 text-xs text-ink-soft">{FIELD_HINT.gender}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="جنس">
                    {(Object.keys(GENDER_LABEL) as Gender[]).map((g) => (
                      <button
                        key={g}
                        type="button"
                        role="radio"
                        aria-checked={draft === g}
                        onClick={() => setDraft(g)}
                        className={`h-11 rounded-full border text-base ${draft === g ? "border-teal bg-teal text-on-media" : "border-chip-border bg-surface"}`}
                      >
                        {GENDER_LABEL[g]}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <label className="mt-4 block">
                    <span className="text-xs text-ink-soft/60">{FIELD_LABEL[field]}</span>
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      maxLength={field === "name" ? NAME_MAX : BIO_MAX}
                      autoFocus
                      className="block w-full border-b-[1.5px] border-teal bg-transparent py-2 text-lg outline-hidden"
                    />
                  </label>
                  {field === "bio" ? (
                    <p className="mt-1.5 text-[11px] text-ink-soft" dir="ltr" style={{ textAlign: "right" }}>
                      {draft.length}/{BIO_MAX}
                    </p>
                  ) : null}
                </>
              )}
              <div className="mt-6 flex justify-end">
                <button type="submit" aria-label="حفظ" disabled={!valid || save.isPending} className="grid size-14 place-items-center rounded-full bg-teal text-on-media disabled:opacity-50">
                  <Check className="size-7" strokeWidth={3} />
                </button>
              </div>
            </form>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
