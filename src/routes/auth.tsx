import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Check, ChevronRight, Fingerprint, Globe2, LoaderCircle, Mail, Mic2, Search, UserRound, Venus, Mars, X } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { AuthShell, BrandLogo, BrandName, TermsNote, VoiceWave } from "@/components/auth/AuthShell";
import { AUTH_KEY, useAuthUser } from "@/hooks/use-auth";
import { setAvatar } from "@/lib/rooms-data";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — الوحدة العربية" },
      { name: "description", content: "سجّل الدخول وأكمل بيانات حسابك في الوحدة العربية." },
      { property: "og:title", content: "تسجيل الدخول — الوحدة العربية" },
    ],
  }),
  component: AuthPage,
});

type Country = { code: string; name: string; en: string };
const COUNTRIES: Country[] = [
  { code: "AE", name: "الإمارات", en: "United Arab Emirates" },
  { code: "JO", name: "الأردن", en: "Jordan" },
  { code: "BH", name: "البحرين", en: "Bahrain" },
  { code: "DZ", name: "الجزائر", en: "Algeria" },
  { code: "SA", name: "السعودية", en: "Saudi Arabia" },
  { code: "SD", name: "السودان", en: "Sudan" },
  { code: "SO", name: "الصومال", en: "Somalia" },
  { code: "IQ", name: "العراق", en: "Iraq" },
  { code: "KW", name: "الكويت", en: "Kuwait" },
  { code: "MA", name: "المغرب", en: "Morocco" },
  { code: "YE", name: "اليمن", en: "Yemen" },
  { code: "TR", name: "تركيا", en: "Türkiye" },
  { code: "TN", name: "تونس", en: "Tunisia" },
  { code: "KM", name: "جزر القمر", en: "Comoros" },
  { code: "DJ", name: "جيبوتي", en: "Djibouti" },
  { code: "SY", name: "سوريا", en: "Syria" },
  { code: "OM", name: "عُمان", en: "Oman" },
  { code: "PS", name: "فلسطين", en: "Palestine" },
  { code: "QA", name: "قطر", en: "Qatar" },
  { code: "LB", name: "لبنان", en: "Lebanon" },
  { code: "LY", name: "ليبيا", en: "Libya" },
  { code: "EG", name: "مصر", en: "Egypt" },
  { code: "MR", name: "موريتانيا", en: "Mauritania" },
];
const flagEmoji = (code: string) => String.fromCodePoint(...code.toUpperCase().split("").map((c) => 127397 + c.charCodeAt(0)));
const fold = (value: string) => value.trim().toLowerCase().replace(/[أإآ]/g, "ا");
const normalizeAccountId = (value: string) => value
  .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
  .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
  .replace(/[^0-9]/g, "");

type ProfileRecord = {
  display_name: string;
  avatar_url: string | null;
  avatar: string | null;
  country: string | null;
  setup_complete: boolean;
  setup_step: string | null;
  metadata: Record<string, unknown> | null;
};

function AuthPage() {
  const { user, loading } = useAuthUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"google" | "email" | "id">("google");
  const [email, setEmail] = useState("");
  const [accountId, setAccountId] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [step, setStep] = useState<"profile" | "country">("profile");
  const [name, setName] = useState("");
  const [birthday, setBirthday] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [country, setCountry] = useState("");
  const [countrySearch, setCountrySearch] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user?.id) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    let alive = true;
    setProfileLoading(true);
    void (async () => {
      try {
        const { data, error: readError } = await (supabase as any)
          .from("profiles")
          .select("display_name,avatar_url,avatar,country,setup_complete,setup_step,metadata")
          .eq("id", user.id)
          .maybeSingle();
        if (!alive) return;
        if (readError) throw readError;
        const row = data as ProfileRecord | null;
        setProfile(row);
        setName(row?.display_name || user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "");
        setCountry(COUNTRIES.find((c) => fold(c.name) === fold(row?.country ?? ""))?.code ?? "");
        if (row?.setup_complete && row.country) void navigate({ to: "/", replace: true });
      } catch (cause) {
        if (!alive) return;
        setError(cause instanceof Error ? "تعذّر تحميل بيانات الحساب: " + cause.message : "تعذّر تحميل بيانات الحساب.");
        setProfile(null);
      } finally {
        if (alive) setProfileLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [user?.id, navigate]);

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const filteredCountries = useMemo(() => {
    const q = fold(countrySearch);
    return COUNTRIES.filter((item) => !q || fold(item.name).includes(q) || fold(item.en).includes(q));
  }, [countrySearch]);

  const signInWithGoogle = async () => {
    setBusy(true);
    setError("");
    try {
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
          queryParams: { prompt: "select_account" },
        },
      });
      if (signInError) throw signInError;
    } catch (cause) {
      setError(cause instanceof Error ? "تعذّر تسجيل الدخول بحساب Google: " + cause.message : "تعذّر الاتصال بحساب Google.");
      setBusy(false);
    }
  };

  const signInWithPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      let loginEmail = email.trim().toLowerCase();
      if (mode === "id") {
        const normalizedId = normalizeAccountId(accountId);
        if (!normalizedId || normalizedId.length > 20) {
          setError("أدخل رقم ID صحيحًا.");
          return;
        }
        const { data: verifiedEmail, error: verifyError } = await supabase.rpc("verify_id_password", {
          p_uid: normalizedId,
          p_password: password,
        });
        if (verifyError) throw verifyError;
        if (typeof verifiedEmail !== "string" || !verifiedEmail.trim()) {
          setError("رقم ID أو كلمة المرور غير صحيحة.");
          return;
        }
        loginEmail = verifiedEmail.trim().toLowerCase();
      }
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      if (signInError) throw signInError;
      if (!data.user) throw new Error("لم يتم العثور على الحساب.");
      queryClient.setQueryData(AUTH_KEY, data.user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذّر تسجيل الدخول.");
    } finally {
      setBusy(false);
    }
  };

  const finishSetup = async () => {
    if (!user || !country || name.trim().length < 2 || !birthday || !gender) return;
    setBusy(true);
    setError("");
    try {
      const selected = COUNTRIES.find((item) => item.code === country);
      if (!selected) throw new Error("اختر الدولة من القائمة.");
      const metadata = {
        ...(profile?.metadata && typeof profile.metadata === "object" ? profile.metadata : {}),
        birthday,
        gender,
        country_code: selected.code,
      };
      const googleAvatar = user.user_metadata?.avatar_url || user.user_metadata?.picture || null;
      const db = supabase as any;
      const { error: saveError } = await db.from("profiles").upsert({
        id: user.id,
        display_name: name.trim(),
        country: selected.name,
        avatar_url: profile?.avatar_url || profile?.avatar || googleAvatar,
        metadata,
        setup_step: "profile",
        setup_complete: false,
      }, { onConflict: "id" });
      if (saveError) throw saveError;
      if (photo) await setAvatar(user.id, photo, profile?.avatar_url || profile?.avatar || null);
      const { error: completeError } = await db.from("profiles")
        .update({ setup_step: "done", setup_complete: true })
        .eq("id", user.id);
      if (completeError) throw completeError;
      await queryClient.invalidateQueries();
      await navigate({ to: "/", replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذّر حفظ بيانات الحساب. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  };

  const submitSetup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step === "profile") {
      if (name.trim().length < 2 || !birthday || !gender) {
        setError("أكمل الاسم وتاريخ الميلاد والجنس أولاً.");
        return;
      }
      if (birthday >= new Date().toISOString().slice(0, 10)) {
        setError("اختر تاريخ ميلاد صحيحًا.");
        return;
      }
      setError("");
      setStep("country");
      return;
    }
    void finishSetup();
  };

  const avatarUrl = preview || profile?.avatar_url || profile?.avatar || user?.user_metadata?.avatar_url || user?.user_metadata?.picture || "";
  const showSetup = !!user && !loading && !profileLoading && !(profile?.setup_complete && profile.country);

  return (
    <AuthShell>
      {loading || profileLoading ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-white/75">
          <LoaderCircle className="size-9 animate-spin text-amber-200" />
          <p>جارٍ تجهيز حسابك…</p>
        </div>
      ) : showSetup ? (
        <form onSubmit={submitSetup} noValidate className="flex min-h-0 flex-1 flex-col">
          <header className="flex h-10 shrink-0 items-center gap-3">
            <button type="button" onClick={() => step === "country" ? setStep("profile") : void supabase.auth.signOut()} aria-label="رجوع" className="grid size-10 place-items-center rounded-full text-white/80 hover:bg-white/10"><ChevronRight className="size-6" /></button>
            <div className="flex flex-1 gap-1.5"><span className="h-1.5 flex-1 rounded-full bg-amber-300" /><span className={"h-1.5 flex-1 rounded-full " + (step === "country" ? "bg-amber-300" : "bg-white/15")} /></div>
            <span dir="ltr" className="text-xs text-white/60">{step === "profile" ? "1 / 2" : "2 / 2"}</span>
          </header>
          {step === "profile" ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="mt-3 text-center"><h1 className="text-2xl font-extrabold">أهلاً بك في <BrandName className="text-3xl" /></h1><p className="mt-1 text-sm text-white/60">أكمل بياناتك عشان أصدقاءك يعرفوك</p></div>
              <div className="flex flex-1 flex-col justify-evenly py-3">
                <div className="flex flex-col items-center">
                  <button type="button" onClick={() => fileRef.current?.click()} className="group relative rounded-full p-1">
                    <span className="absolute -inset-3 rounded-full bg-violet-500/35 blur-2xl" />
                    <span className="absolute -inset-1 rounded-full border-2 border-amber-200 shadow-[0_0_25px_rgba(245,190,70,.45)]" />
                    <span className="relative grid size-28 place-items-center overflow-hidden rounded-full bg-[#17152d]">{avatarUrl ? <img src={avatarUrl} alt="" className="size-full object-cover" /> : <UserRound className="size-12 text-amber-100" />}</span>
                    <span className="absolute bottom-0 left-0 grid size-9 place-items-center rounded-full border-2 border-[#090817] bg-gradient-to-br from-amber-100 to-amber-500 text-slate-950"><Camera className="size-4" /></span>
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) { setPhoto(file); setPreview(URL.createObjectURL(file)); } }} />
                  <span className="mt-3 text-xs font-bold text-amber-100/80">اضغط لإضافة صورتك أو تغييرها</span>
                </div>
                <div className="rounded-3xl border border-violet-200/20 bg-white/[0.07] p-4 shadow-2xl backdrop-blur-xl">
                  <label className="mb-1.5 block text-sm font-bold text-white/80">الاسم المستعار</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} required placeholder="اكتب اسمك" className="h-12 w-full rounded-2xl border border-white/15 bg-black/20 px-4 outline-none placeholder:text-white/35 focus:border-amber-200" />
                  <label className="mb-1.5 mt-3 block text-sm font-bold text-white/80">تاريخ الميلاد</label>
                  <input type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} required className="h-12 w-full rounded-2xl border border-white/15 bg-black/20 px-4 text-white outline-none focus:border-amber-200" />
                  <span className="mb-2 mt-3 block text-sm font-bold text-white/80">الجنس</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setGender("male")} className={"h-11 rounded-2xl border font-bold " + (gender === "male" ? "border-amber-200 bg-amber-200/15 text-amber-100" : "border-white/15 bg-black/20 text-white/70")}><Mars className="me-2 inline size-4" />ذكر</button>
                    <button type="button" onClick={() => setGender("female")} className={"h-11 rounded-2xl border font-bold " + (gender === "female" ? "border-amber-200 bg-amber-200/15 text-amber-100" : "border-white/15 bg-black/20 text-white/70")}><Venus className="me-2 inline size-4" />أنثى</button>
                  </div>
                </div>
              </div>
              <button type="submit" className="h-12 shrink-0 rounded-full bg-gradient-to-r from-amber-100 via-amber-300 to-yellow-600 font-extrabold text-[#21152c] shadow-[0_8px_25px_rgba(220,170,65,.25)]">التالي</button>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="mt-4 text-center"><h1 className="text-2xl font-extrabold">اختر دولتك</h1><p className="mt-1 text-sm text-white/60">سيظهر علم دولتك بجانب اسمك وفي الغرف</p></div>
              <div className="relative mt-5"><Search className="absolute right-4 top-1/2 size-4 -translate-y-1/2 text-amber-200" /><input value={countrySearch} onChange={(e) => setCountrySearch(e.target.value)} placeholder="ابحث عن دولتك" className="h-12 w-full rounded-2xl border border-white/15 bg-white/10 pr-11 pl-4 outline-none focus:border-amber-200" /></div>
              <div className="mt-3 flex justify-between px-1 text-xs text-white/55"><span>الدول المتاحة</span><span>{filteredCountries.length}</span></div>
              <ul className="mt-2 min-h-0 flex-1 space-y-2 overflow-y-auto pb-4">{filteredCountries.map((item) => <li key={item.code}><button type="button" onClick={() => setCountry(item.code)} className={"flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-right " + (country === item.code ? "border-amber-200 bg-amber-200/15" : "border-white/10 bg-white/[0.06]")}><span className="text-2xl">{flagEmoji(item.code)}</span><span className="min-w-0 flex-1 font-bold">{item.name}<span dir="ltr" className="block text-right text-xs font-normal text-white/50">{item.en}</span></span>{country === item.code ? <Check className="size-5 text-amber-200" /> : null}</button></li>)}</ul>
              <button type="submit" disabled={!country || busy} className="h-12 shrink-0 rounded-full bg-gradient-to-r from-amber-100 via-amber-300 to-yellow-600 font-extrabold text-[#21152c] disabled:opacity-40">{busy ? "جارٍ حفظ الحساب…" : "إنهاء وإدخال التطبيق"}</button>
            </div>
          )}
          {error ? <p role="alert" className="mt-3 rounded-xl bg-red-500/15 p-3 text-center text-sm text-red-200">{error}</p> : null}
        </form>
      ) : mode !== "google" ? (
        <div className="flex flex-1 flex-col">
          <header className="flex h-10 items-center"><button type="button" onClick={() => { setMode("google"); setError(""); }} aria-label="رجوع" className="grid size-10 place-items-center rounded-full hover:bg-white/10"><ChevronRight className="size-6" /></button></header>
          <div className="shrink-0 text-center"><BrandLogo className="h-[min(20dvh,11rem)]" /><h1 className="mt-1 text-2xl font-extrabold">أهلاً بك في <BrandName className="text-3xl" /></h1></div>
          <div className="mt-5 rounded-3xl border border-violet-200/20 bg-white/[0.07] p-5 shadow-2xl backdrop-blur-xl">
            <h2 className="mb-4 text-center text-lg font-extrabold">{mode === "id" ? "تسجيل الدخول بالمعرّف" : "تسجيل الدخول بالبريد"}</h2>
            <form onSubmit={signInWithPassword} className="space-y-3">
              {mode === "email" ? <input type="email" required dir="ltr" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="البريد الإلكتروني" className="h-12 w-full rounded-2xl border border-white/15 bg-black/20 px-4 text-left outline-none focus:border-amber-200" /> : <input required dir="ltr" inputMode="numeric" autoComplete="username" value={accountId} onChange={(e) => setAccountId(normalizeAccountId(e.target.value))} placeholder="رقم الحساب ID" className="h-12 w-full rounded-2xl border border-white/15 bg-black/20 px-4 text-left outline-none focus:border-amber-200" />}
              <input type="password" required dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="كلمة المرور" className="h-12 w-full rounded-2xl border border-white/15 bg-black/20 px-4 text-left outline-none focus:border-amber-200" />
              <button type="submit" disabled={busy} className="h-12 w-full rounded-full bg-gradient-to-r from-amber-100 via-amber-300 to-yellow-600 font-extrabold text-[#21152c] disabled:opacity-50">{busy ? "جارٍ التحقق…" : "تسجيل الدخول"}</button>
            </form>
            {error ? <p role="alert" className="mt-3 text-center text-sm text-red-200">{error}</p> : null}
            <button type="button" onClick={() => setMode(mode === "id" ? "email" : "id")} className="mt-4 w-full text-center text-sm text-amber-100 underline">{mode === "id" ? "الدخول بالبريد الإلكتروني" : "الدخول برقم ID"}</button>
            <button type="button" onClick={signInWithGoogle} disabled={busy} className="mt-3 flex h-12 w-full items-center justify-center gap-3 rounded-full border border-white/15 bg-white text-slate-800 font-bold disabled:opacity-50">{busy ? <LoaderCircle className="size-5 animate-spin" /> : <GoogleMark />}المتابعة باستخدام Google</button>
          </div>
          <div className="mt-auto pt-4"><TermsNote /></div>
        </div>
      ) : (
        <>
          <button type="button" aria-label="بلاغ" className="absolute left-5 top-[max(1rem,env(safe-area-inset-top))] z-10 grid size-9 place-items-center rounded-full border border-violet-200/30 bg-gradient-to-br from-violet-500 to-indigo-800 text-amber-100 shadow-lg"><span className="text-lg">!</span></button>
          <section className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
            <BrandLogo className="h-[min(38dvh,20rem)]" />
            <h1 className="mt-1 text-5xl leading-tight tracking-wide"><BrandName /></h1>
            <p className="mt-2 text-base text-white/60">عالمك الصوتي المباشر.. صوتك يوصل لكل مكان</p>
            <VoiceWave className="mt-2" />
            <ul className="mt-5 flex flex-wrap justify-center gap-2">
              {["غرف صوتية","هدايا فاخرة","أصدقاء جدد"].map((label) => <li key={label} className="rounded-full border border-violet-200/20 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-md">{label}</li>)}
            </ul>
          </section>
          <section className="mt-4 flex shrink-0 flex-col gap-3">
            <button type="button" onClick={() => setMode("id")} className="h-14 w-full rounded-full border border-violet-300/50 bg-gradient-to-r from-violet-500 via-fuchsia-600 to-indigo-700 font-extrabold text-white shadow-[0_12px_32px_rgba(91,33,182,.4)]">تسجيل الدخول بالمعرّف</button>
            <button type="button" onClick={signInWithGoogle} disabled={busy} className="flex h-14 w-full items-center justify-center gap-3 rounded-full border border-white/25 bg-[#f8f8fa] font-bold text-slate-800 shadow-xl disabled:opacity-50">{busy ? <LoaderCircle className="size-5 animate-spin" /> : <GoogleMark />}المتابعة باستخدام Google</button>
            <button type="button" onClick={() => setMode("email")} className="text-sm text-white/70 underline">الدخول بالبريد الإلكتروني</button>
            <TermsNote />
          </section>
        </>
      )}
    </AuthShell>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"/>
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2A20 20 0 0 0 24 44Z"/>
      <path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7v-5.2H5.8a20 20 0 0 0 0 17.4l6.8-5.2Z"/>
      <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3l5.8-5.8A19.7 19.7 0 0 0 24 4 20 20 0 0 0 5.8 15.3l6.8 5.2C14.2 15.7 18.7 12.1 24 12.1Z"/>
    </svg>
  );
}
