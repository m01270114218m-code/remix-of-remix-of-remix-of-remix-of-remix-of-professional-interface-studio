import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Check, ChevronRight, Fingerprint, Globe2, LoaderCircle, Mail, Mic2, Search, UserRound, Venus, Mars, X } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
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
    <main className="relative flex min-h-dvh justify-center overflow-hidden bg-[#07111f] text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-28 -top-24 size-[80vw] rounded-full bg-cyan-500/20 blur-[90px]" />
        <div className="absolute -bottom-28 -left-28 size-[75vw] rounded-full bg-violet-600/20 blur-[100px]" />
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(#d8c18a 1px, transparent 1px)", backgroundSize: "34px 34px" }} />
      </div>
      <div className="relative flex min-h-dvh w-full max-w-md flex-col overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
        <header className="flex items-center justify-center gap-3 pt-5">
          <span className="grid size-14 place-items-center rounded-2xl border border-amber-200/30 bg-white/10 shadow-[0_0_35px_rgba(245,190,70,.18)]">
            <Mic2 className="size-8 text-amber-200" />
          </span>
          <span className="text-right">
            <span className="block text-2xl font-black tracking-wide text-amber-100">الوحدة العربية</span>
            <span className="mt-1 block text-xs text-white/60">صوتك يجمعنا من كل مكان</span>
          </span>
        </header>

        {loading || profileLoading ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-white/75">
            <LoaderCircle className="size-9 animate-spin text-amber-200" />
            <p>جارٍ تجهيز حسابك…</p>
          </div>
        ) : showSetup ? (
          <form onSubmit={submitSetup} className="mt-8 flex flex-1 flex-col">
            <div className="mb-5 flex items-center gap-2">
              <button type="button" onClick={() => step === "country" ? setStep("profile") : void supabase.auth.signOut()} className="grid size-10 place-items-center rounded-full bg-white/10" aria-label="رجوع">
                <ChevronRight className="size-5" />
              </button>
              <div className="flex flex-1 gap-1.5">
                <span className="h-1.5 flex-1 rounded-full bg-amber-300" />
                <span className={`h-1.5 flex-1 rounded-full ${step === "country" ? "bg-amber-300" : "bg-white/15"}`} />
              </div>
              <span className="text-xs text-white/60" dir="ltr">{step === "profile" ? "1 / 2" : "2 / 2"}</span>
            </div>
            {step === "profile" ? (
              <>
                <h1 className="text-center text-2xl font-extrabold">بيانات حسابك</h1>
                <p className="mt-1 text-center text-sm text-white/60">اختر صورتك واسمك وبياناتك الأساسية</p>
                <div className="mt-6 flex flex-col items-center">
                  <button type="button" onClick={() => fileRef.current?.click()} className="relative grid size-28 place-items-center rounded-full border-2 border-amber-200/80 bg-white/10 p-1 shadow-[0_0_30px_rgba(245,190,70,.2)]">
                    <span className="grid size-full place-items-center overflow-hidden rounded-full bg-slate-800">
                      {avatarUrl ? <img src={avatarUrl} alt="" className="size-full object-cover" /> : <UserRound className="size-12 text-white/60" />}
                    </span>
                    <span className="absolute bottom-0 left-0 grid size-9 place-items-center rounded-full border-2 border-[#07111f] bg-amber-300 text-slate-950"><Camera className="size-4" /></span>
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) { setPhoto(file); setPreview(URL.createObjectURL(file)); }
                  }} />
                  <span className="mt-2 text-xs text-amber-100/80">اضغط لاختيار صورة الحساب</span>
                </div>
                <div className="mt-6 space-y-3 rounded-3xl border border-white/10 bg-white/[0.07] p-4 shadow-2xl backdrop-blur-xl">
                  <label className="block text-sm font-bold text-white/80">الاسم الظاهر</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required placeholder="اكتب اسمك" className="h-12 w-full rounded-xl border border-white/15 bg-black/20 px-4 text-base outline-none placeholder:text-white/35 focus:border-amber-200" />
                  <label className="block text-sm font-bold text-white/80">تاريخ الميلاد</label>
                  <input type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} required className="h-12 w-full rounded-xl border border-white/15 bg-black/20 px-4 text-base text-white outline-none focus:border-amber-200" />
                  <span className="block text-sm font-bold text-white/80">الجنس</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setGender("male")} className={`flex h-11 items-center justify-center gap-2 rounded-xl border ${gender === "male" ? "border-amber-200 bg-amber-200/15 text-amber-100" : "border-white/15 bg-black/20 text-white/70"}`}><Mars className="size-4" /> ذكر</button>
                    <button type="button" onClick={() => setGender("female")} className={`flex h-11 items-center justify-center gap-2 rounded-xl border ${gender === "female" ? "border-amber-200 bg-amber-200/15 text-amber-100" : "border-white/15 bg-black/20 text-white/70"}`}><Venus className="size-4" /> أنثى</button>
                  </div>
                </div>
                <button type="submit" className="mt-auto h-12 rounded-full bg-gradient-to-l from-amber-200 to-yellow-500 font-extrabold text-slate-950 shadow-lg">التالي</button>
              </>
            ) : (
              <>
                <h1 className="text-center text-2xl font-extrabold">اختر دولتك</h1>
                <p className="mt-1 text-center text-sm text-white/60">سيظهر علم دولتك بجانب اسمك وفي الغرف</p>
                <div className="relative mt-5">
                  <Search className="absolute right-4 top-1/2 size-4 -translate-y-1/2 text-amber-200" />
                  <input value={countrySearch} onChange={(e) => setCountrySearch(e.target.value)} placeholder="ابحث عن دولتك" className="h-12 w-full rounded-xl border border-white/15 bg-white/10 pr-11 pl-4 outline-none focus:border-amber-200" />
                  {countrySearch && <button type="button" onClick={() => setCountrySearch("")} className="absolute left-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/10"><X className="size-4" /></button>}
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-white/55"><span>الدول المتاحة</span><span>{filteredCountries.length}</span></div>
                <ul className="mt-2 min-h-0 flex-1 space-y-2 overflow-y-auto pb-4">
                  {filteredCountries.map((item) => (
                    <li key={item.code}>
                      <button type="button" onClick={() => setCountry(item.code)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-right ${country === item.code ? "border-amber-200 bg-amber-200/15" : "border-white/10 bg-white/[0.06]"}`}>
                        <span className="text-2xl">{flagEmoji(item.code)}</span>
                        <span className="min-w-0 flex-1"><span className="block font-bold">{item.name}</span><span dir="ltr" className="block text-right text-xs text-white/50">{item.en}</span></span>
                        <span className={`grid size-6 place-items-center rounded-full border ${country === item.code ? "border-amber-200 bg-amber-200 text-slate-950" : "border-white/30"}`}>{country === item.code ? <Check className="size-4" /> : null}</span>
                      </button>
                    </li>
                  ))}
                  {!filteredCountries.length && <li className="py-8 text-center text-sm text-white/55">لا توجد دولة بهذا الاسم</li>}
                </ul>
                <button type="submit" disabled={!country || busy} className="h-12 shrink-0 rounded-full bg-gradient-to-l from-amber-200 to-yellow-500 font-extrabold text-slate-950 shadow-lg disabled:opacity-40">{busy ? "جارٍ حفظ الحساب…" : "إنهاء وإدخال التطبيق"}</button>
              </>
            )}
            {error ? <p role="alert" className="mt-3 rounded-xl bg-red-500/15 p-3 text-center text-sm text-red-200">{error}</p> : null}
          </form>
        ) : (
          <div className="my-auto">
            <div className="mb-7 text-center">
              <div className="mx-auto grid size-36 place-items-center rounded-full border border-amber-200/20 bg-gradient-to-br from-cyan-400/20 to-violet-500/20 shadow-[0_0_65px_rgba(245,190,70,.15)]">
                <Globe2 className="size-20 text-amber-100" strokeWidth={1.2} />
              </div>
              <h1 className="mt-6 text-3xl font-black text-amber-100">أهلاً بك في الوحدة العربية</h1>
              <p className="mt-2 text-sm leading-7 text-white/65">غرف صوتية، أصدقاء جدد، وتجربة تجمع الجميع في مكان واحد.</p>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/[0.07] p-5 shadow-2xl backdrop-blur-xl">
              <button type="button" onClick={signInWithGoogle} disabled={busy} className="flex h-12 w-full items-center justify-center gap-3 rounded-full bg-white font-bold text-slate-800 disabled:opacity-50">
                {busy ? <LoaderCircle className="size-5 animate-spin" /> : <GoogleMark />}
                المتابعة باستخدام Google
              </button>
              <div className="my-5 flex items-center gap-3 text-xs text-white/45"><span className="h-px flex-1 bg-white/15" /> أو <span className="h-px flex-1 bg-white/15" /></div>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/20 p-1">
                <button type="button" onClick={() => { setMode("email"); setError(""); }} className={`h-10 rounded-lg text-sm font-bold ${mode === "email" ? "bg-white text-slate-900" : "text-white/60"}`}><Mail className="me-1 inline size-4" /> البريد</button>
                <button type="button" onClick={() => { setMode("id"); setError(""); }} className={`h-10 rounded-lg text-sm font-bold ${mode === "id" ? "bg-white text-slate-900" : "text-white/60"}`}><Fingerprint className="me-1 inline size-4" /> رقم ID</button>
              </div>
              <form onSubmit={signInWithPassword} className="mt-3 space-y-2.5">
                {mode === "email" ? (
                  <input type="email" required dir="ltr" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="البريد الإلكتروني" className="h-12 w-full rounded-xl border border-white/15 bg-black/20 px-4 text-left outline-none focus:border-amber-200" />
                ) : (
                  <input required dir="ltr" inputMode="numeric" autoComplete="username" value={accountId} onChange={(e) => setAccountId(normalizeAccountId(e.target.value))} placeholder="رقم الحساب ID" className="h-12 w-full rounded-xl border border-white/15 bg-black/20 px-4 text-left outline-none focus:border-amber-200" />
                )}
                <input type="password" required dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="كلمة المرور" className="h-12 w-full rounded-xl border border-white/15 bg-black/20 px-4 text-left outline-none focus:border-amber-200" />
                <button type="submit" disabled={busy} className="h-12 w-full rounded-full border border-amber-200/40 bg-amber-200/10 font-bold text-amber-100 disabled:opacity-50">{busy ? "جارٍ التحقق…" : "تسجيل الدخول"}</button>
              </form>
              {error ? <p role="alert" className="mt-3 text-center text-sm text-red-200">{error}</p> : null}
              <p className="mt-4 text-center text-[11px] leading-5 text-white/40">بتسجيل الدخول أنت توافق على شروط الاستخدام وسياسة الخصوصية.</p>
            </div>
          </div>
        )}
      </div>
    </main>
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
