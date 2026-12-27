import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Camera, Check, ChevronRight, Eye, EyeOff, Gift, Globe2, Info, LoaderCircle, LockKeyhole, Mail, Mars, Mic, Search, UserRound, Venus } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { AuthShell, BrandLogo, BrandName, TermsNote, VoiceWave } from "@/components/auth/AuthShell";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { ReportButton } from "@/components/auth/ReportButton";
import { CountryFlag } from "@/components/auth/CountryFlag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { daysInMonth } from "@/lib/birthday";
import { cn } from "@/lib/utils";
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


const authInputClass = "h-14 rounded-2xl border-royal-light/25 bg-background/60 pr-[4.25rem] pl-4 text-right text-base font-medium placeholder:font-normal placeholder:text-muted-foreground/80 focus-visible:border-royal-light focus-visible:ring-3 focus-visible:ring-royal-light/25 md:text-base short:h-12";

function AuthField({ id, label, icon, trailing, children }: { id: string; label: string; icon: ReactNode; trailing?: ReactNode; children: ReactNode }) {
  return <div><Label htmlFor={id} className="sr-only">{label}</Label><div className="group relative"><span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center gap-3 text-royal-light/80 transition-colors group-focus-within:text-foreground"><span className="flex w-6 justify-center text-sm font-extrabold tracking-wider [&_svg]:size-[1.125rem]">{icon}</span><span className="h-5 w-px bg-royal-light/35" /></span>{children}{trailing}</div></div>;
}

function AuthPage() {
  const { user, loading } = useAuthUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"google" | "email" | "id">("google");
  const [email, setEmail] = useState("");
  const [accountId, setAccountId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [step, setStep] = useState<"profile" | "country">("profile");
  const [name, setName] = useState("");
  const [birthday, setBirthday] = useState("");
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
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

  const years = useMemo(() => { const latest = new Date().getFullYear(); return Array.from({ length: latest - 1940 + 1 }, (_, i) => String(latest - i)); }, []);
  const maxDay = daysInMonth(year, month);
  const days = Array.from({ length: maxDay }, (_, i) => String(i + 1));
  const dayValid = day !== "" && Number(day) <= maxDay;
  const profileReady = name.trim().length >= 2 && dayValid && month !== "" && year !== "" && gender !== "";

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

      // Complete the account profile independently from the optional avatar upload.
      // A storage permission/network issue must not discard the user's name and country.
      const { error: completeError } = await db.from("profiles")
        .update({ setup_step: "done", setup_complete: true })
        .eq("id", user.id);
      if (completeError) throw completeError;

      let avatarWarning = "";
      if (photo) {
        try {
          await setAvatar(user.id, photo, profile?.avatar_url || profile?.avatar || null);
        } catch (avatarError) {
          const detail = avatarError && typeof avatarError === "object" && "message" in avatarError
            ? String((avatarError as { message?: unknown }).message || "")
            : "";
          console.warn("[Auth] Profile saved, but avatar upload failed:", avatarError);
          avatarWarning = detail ? ` تم حفظ بيانات الحساب، لكن تعذر رفع الصورة: ${detail}` : " تم حفظ بيانات الحساب، لكن تعذر رفع الصورة.";
        }
      }
      await queryClient.invalidateQueries();
      await navigate({ to: "/", replace: true });
      if (avatarWarning) setError(avatarWarning);
    } catch (cause) {
      const details = cause && typeof cause === "object"
        ? [
            "message" in cause ? String((cause as { message?: unknown }).message || "") : "",
            "details" in cause ? String((cause as { details?: unknown }).details || "") : "",
            "hint" in cause ? String((cause as { hint?: unknown }).hint || "") : "",
            "code" in cause ? `[${String((cause as { code?: unknown }).code || "")}]` : "",
          ].filter(Boolean).join(" — ")
        : typeof cause === "string" ? cause : "";
      console.error("[Auth] Failed to save account profile:", cause);
      setError(details ? `تعذّر حفظ بيانات الحساب: ${details}` : "تعذّر حفظ بيانات الحساب. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  };

  const submitSetup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step === "profile") {
      if (!profileReady) {
        setError("أكمل الاسم وتاريخ الميلاد والجنس أولاً.");
        return;
      }
      const birthdayValue = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
      if (birthdayValue >= new Date().toISOString().slice(0, 10)) {
        setError("اختر تاريخ ميلاد صحيحًا.");
        return;
      }
      setBirthday(birthdayValue);
      setError("");
      setStep("country");
      return;
    }
    void finishSetup();
  };

  const avatarUrl = preview || profile?.avatar_url || profile?.avatar || user?.user_metadata?.avatar_url || user?.user_metadata?.picture || "";
  const showSetup = !!user && !loading && !profileLoading && !(profile?.setup_complete && profile.country);

  const highlights = [
    { icon: Mic, label: "غرف صوتية" },
    { icon: Gift, label: "هدايا فاخرة" },
    { icon: Globe2, label: "أصدقاء جدد" },
  ];
  const tagline = ["عالمك", "الصوتي", "المباشر..", "صوتك", "يوصل", "لكل", "مكان"];

  return (
    <AuthShell>
      {loading || profileLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <LoaderCircle className="size-8 animate-spin text-primary" />
        </div>
      ) : showSetup ? (
        <form onSubmit={submitSetup} noValidate className="flex min-h-0 flex-1 flex-col">
          <header className="flex h-10 shrink-0 items-center gap-3 short:h-8">
            <Button type="button" variant="ghost" size="icon-lg" className="rounded-full" aria-label="رجوع" onClick={() => step === "country" ? setStep("profile") : void supabase.auth.signOut()}>
              <ChevronRight className="size-6" />
            </Button>
            <div className="flex flex-1 gap-1.5"><span className="h-1.5 flex-1 rounded-full bg-primary" /><span className={"h-1.5 flex-1 rounded-full " + (step === "country" ? "bg-primary" : "bg-foreground/10")} /></div>
            <span dir="ltr" className="w-10 text-left text-xs font-bold text-muted-foreground">{step === "profile" ? "1 / 2" : "2 / 2"}</span>
          </header>
          {step === "profile" ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="animate-rise mt-3 shrink-0 text-center short:mt-1.5">
                <h1 className="text-2xl font-extrabold short:text-xl">أهلاً بك في <BrandName className="text-3xl tracking-wide short:text-2xl" /></h1>
                <p className="mt-1 text-sm text-muted-foreground short:text-xs">أكمل بياناتك عشان أصدقاءك يعرفوك</p>
              </div>
              <div className="flex min-h-0 flex-1 flex-col justify-evenly py-2 short:py-1">
                <div className="animate-rise flex shrink-0 flex-col items-center" style={{ animationDelay: "100ms" }}>
                  <button type="button" aria-label="اختيار الصورة الرمزية" onClick={() => fileRef.current?.click()} className="group relative cursor-pointer rounded-full focus-visible:ring-3 focus-visible:ring-royal-light/50 focus-visible:outline-hidden">
                    <span aria-hidden="true" className="animate-halo absolute -inset-4 rounded-full bg-accent/50 blur-2xl" />
                    <span aria-hidden="true" className="animate-spin-slow bg-edge-flow absolute -inset-1 rounded-full" />
                    <span className="relative flex size-[clamp(5.5rem,17dvh,8.5rem)] items-center justify-center overflow-hidden rounded-full bg-card">{avatarUrl ? <img src={avatarUrl} alt="" className="size-full object-cover" /> : <UserRound className="size-[42%] text-royal-light transition-transform group-hover:scale-110" />}</span>
                    <span className="bg-royal-gradient shadow-royal absolute bottom-0 left-0 flex size-9 items-center justify-center rounded-full border-2 border-background"><Camera className="size-4.5" /></span>
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) { setPhoto(file); setPreview(URL.createObjectURL(file)); } }} />
                  <p className="mt-3 text-xs font-bold text-royal-light short:mt-2">{photo ? "اضغط لتغيير الصورة" : "اضغط لإضافة صورتك"}</p>
                </div>
                <div className="animate-rise bg-edge-flow shadow-panel shrink-0 rounded-3xl p-px" style={{ animationDelay: "200ms" }}>
                  <div className="space-y-3.5 rounded-[calc(var(--radius-3xl)-1px)] bg-card/95 p-4 backdrop-blur-xl short:space-y-2 short:p-3">
                    <div className="space-y-1.5 short:space-y-1">
                      <Label htmlFor="nickname" className="text-sm font-bold short:text-xs">الاسم المستعار</Label>
                      <div className="relative">
                        <UserRound className={cn("pointer-events-none absolute top-1/2 right-4 size-4.5 -translate-y-1/2 transition-colors", name.trim() ? "text-royal-light" : "text-muted-foreground/70")} />
                        <Input id="nickname" autoComplete="nickname" maxLength={20} placeholder="اكتب اسمك" value={name} onChange={(e) => setName(e.target.value)} className="h-13 rounded-2xl border-royal-light/25 bg-background/60 pr-11 pl-16 text-base font-medium placeholder:font-normal placeholder:text-muted-foreground/80 focus-visible:border-royal-light focus-visible:ring-3 focus-visible:ring-royal-light/25 md:text-base short:h-11" />
                        <span aria-hidden="true" dir="ltr" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-xs font-bold text-muted-foreground tabular-nums">{name.length} / 20</span>
                      </div>
                    </div>
                    <fieldset className="space-y-1.5 short:space-y-1">
                      <legend className="mb-1.5 flex items-center gap-1.5 text-sm font-bold short:mb-1 short:text-xs"><CalendarDays className="size-4 text-royal-light" />تاريخ الميلاد</legend>
                      <div className="grid grid-cols-[1fr_1.35fr_1.15fr] gap-2">
                        <Select dir="rtl" value={dayValid ? day : ""} onValueChange={setDay}><SelectTrigger aria-label="اليوم" className="h-13 rounded-2xl border-royal-light/25 bg-background/60 px-3 text-sm font-medium focus:border-royal-light focus:ring-3 focus:ring-royal-light/25 data-placeholder:text-muted-foreground/80 short:h-11"><SelectValue placeholder="اليوم" /></SelectTrigger><SelectContent className="max-h-64">{days.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select>
                        <Select dir="rtl" value={month} onValueChange={setMonth}><SelectTrigger aria-label="الشهر" className="h-13 rounded-2xl border-royal-light/25 bg-background/60 px-3 text-sm font-medium focus:border-royal-light focus:ring-3 focus:ring-royal-light/25 data-placeholder:text-muted-foreground/80 short:h-11"><SelectValue placeholder="الشهر" /></SelectTrigger><SelectContent className="max-h-64">{["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"].map((m,i)=><SelectItem key={m} value={String(i+1)}>{m}</SelectItem>)}</SelectContent></Select>
                        <Select dir="rtl" value={year} onValueChange={setYear}><SelectTrigger aria-label="السنة" className="h-13 rounded-2xl border-royal-light/25 bg-background/60 px-3 text-sm font-medium focus:border-royal-light focus:ring-3 focus:ring-royal-light/25 data-placeholder:text-muted-foreground/80 short:h-11"><SelectValue placeholder="السنة" /></SelectTrigger><SelectContent className="max-h-64">{years.map((y)=><SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select>
                      </div>
                    </fieldset>
                    <fieldset>
                      <legend className="mb-1.5 text-sm font-bold short:mb-1 short:text-xs">الجنس</legend>
                      <div role="radiogroup" aria-label="الجنس" className="grid grid-cols-2 gap-2">
                        {([{value:"male",label:"ذكر",Icon:Mars},{value:"female",label:"أنثى",Icon:Venus}] as const).map(({value,label,Icon})=>{const selected=gender===value;return <button key={value} type="button" role="radio" aria-checked={selected} onClick={()=>setGender(value)} className={cn("flex h-14 cursor-pointer items-center justify-center gap-2.5 rounded-2xl border text-base font-bold transition-all duration-300 focus-visible:ring-3 focus-visible:ring-royal-light/40 focus-visible:outline-hidden active:scale-[0.97] short:h-11",selected?"bg-royal-gradient shadow-royal border-royal-light/60 text-foreground":"border-royal-light/25 bg-background/60 text-muted-foreground")}><span className={cn("flex size-8 items-center justify-center rounded-full transition-all duration-300 short:size-7",selected?"scale-110 bg-foreground/20":"bg-royal-light/10")}><Icon className="size-4.5" /></span>{label}</button>;})}
                      </div>
                    </fieldset>
                  </div>
                </div>
              </div>
              <Button type="submit" variant="royal" size="auth" className="shrink-0 short:h-12" disabled={!profileReady}>التالي</Button>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="animate-rise mt-3 shrink-0 text-center"><h1 className="text-2xl font-extrabold">اختر دولتك</h1><p className="mt-1 text-sm text-muted-foreground">هنعرّفك على غرف وأصدقاء من بلدك</p></div>
              <div className="animate-rise relative mt-4 shrink-0"><Search className="pointer-events-none absolute right-4 top-1/2 size-4.5 -translate-y-1/2 text-royal-light" /><input value={countrySearch} onChange={(e) => setCountrySearch(e.target.value)} placeholder="ابحث عن دولتك" className="h-13 w-full rounded-2xl border border-royal-light/25 bg-background/60 pr-11 pl-4 outline-none focus:border-royal-light" /></div>
              <div className="mt-3 flex shrink-0 items-center justify-between px-1 text-xs font-bold text-muted-foreground"><span>{countrySearch.trim() ? "نتائج البحث" : "كل الدول"}</span><span className="rounded-full bg-royal-light/15 px-2.5 py-0.5 text-royal-light">{filteredCountries.length}</span></div>
              <ul className="mt-2 min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pb-8">{filteredCountries.map((item) => <li key={item.code}><button type="button" onClick={() => setCountry(item.code)} className={"flex w-full items-center gap-3.5 rounded-2xl border px-3.5 py-2.5 text-right " + (country === item.code ? "bg-royal-gradient border-royal-light/60" : "border-royal-light/15 bg-card/75")}><CountryFlag code={item.code} className="h-7" /><span className="min-w-0 flex-1"><span className="block text-base font-bold">{item.name}</span><span dir="ltr" className="block text-right text-xs text-muted-foreground">{item.en}</span></span>{country === item.code ? <Check className="size-5" /> : null}</button></li>)}</ul>
              <Button type="submit" variant="royal" size="auth" className="shrink-0 short:h-12" disabled={!country || busy}>{busy ? "جارٍ حفظ الحساب…" : "إنهاء"}</Button>
            </div>
          )}
          {error ? <p role="alert" className="mt-3 rounded-xl bg-destructive/15 p-3 text-center text-sm text-destructive">{error}</p> : null}
        </form>
      ) : mode !== "google" ? (
        <div className="flex flex-1 flex-col">
          <header className="flex h-10 shrink-0 items-center short:h-8">
            <Button type="button" variant="ghost" size="icon-lg" className="rounded-full" aria-label="رجوع" onClick={() => { setMode("google"); setError(""); }}><ChevronRight className="size-6" /></Button>
          </header>
          <div className="shrink-0 text-center">
            <BrandLogo className="animate-rise h-[min(20dvh,11rem)] short:h-[15dvh]" />
            <h1 className="mt-1 text-2xl font-extrabold short:text-xl">أهلاً بك في <BrandName className="text-3xl tracking-wide short:text-2xl" /></h1>
          </div>
          <div className="bg-edge-flow shadow-panel mt-5 shrink-0 rounded-3xl p-px short:mt-2.5" style={{ animationDelay: "150ms" }}>
            <form onSubmit={signInWithPassword} noValidate className="rounded-[calc(var(--radius-3xl)-1px)] bg-card/95 p-5 backdrop-blur-xl short:p-3.5">
              <div className="mb-4 text-center short:mb-2.5"><h2 className="text-lg leading-tight font-extrabold short:text-base">{mode === "id" ? "تسجيل الدخول بالمعرّف" : "تسجيل الدخول بالبريد"}</h2><p className="mt-1 text-xs text-muted-foreground short:hidden">ادخل المعرّف وكلمة المرور الخاصة بحسابك</p></div>
              <div className="space-y-3 short:space-y-2.5">
                <AuthField id={mode === "id" ? "user-id" : "user-email"} label={mode === "id" ? "المعرّف (ID)" : "البريد الإلكتروني"} icon={mode === "id" ? "ID" : <Mail />}>
                  {mode === "id" ? <input id="user-id" dir="ltr" inputMode="numeric" autoComplete="username" placeholder="أدخل المعرّف" value={accountId} onChange={(e) => setAccountId(normalizeAccountId(e.target.value))} className={`${authInputClass} tracking-widest placeholder:tracking-normal`} /> : <input id="user-email" type="email" dir="ltr" autoComplete="email" placeholder="البريد الإلكتروني" value={email} onChange={(e) => setEmail(e.target.value)} className={`${authInputClass} text-left`} />}
                </AuthField>
                <AuthField id="password" label="كلمة المرور" icon={<LockKeyhole />} trailing={<Button type="button" variant="ghost" size="icon-lg" className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full text-muted-foreground" aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</Button>}>
                  <input id="password" dir="ltr" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="أدخل كلمة المرور" value={password} onChange={(e) => setPassword(e.target.value)} className={`${authInputClass} pl-14 text-left`} />
                </AuthField>
              </div>
              <Button type="submit" variant="royal" size="auth" className="mt-4 short:mt-3 short:h-12" disabled={busy}>{busy ? "جارٍ التحقق…" : "تسجيل الدخول"}</Button>
              {error ? <p role="alert" className="mt-3 text-center text-sm text-destructive">{error}</p> : null}
              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground short:hidden"><Info className="size-3.5 text-royal-light" />{mode === "id" ? "المعرّف أرقام فقط، وكلمة المرور 6 أحرف على الأقل" : "استخدم البريد الإلكتروني وكلمة المرور"}</p>
            </form>
          </div>
          <div className="mt-auto shrink-0 pt-3 short:pt-2">
            <div className="mb-3 flex items-center gap-3 text-xs text-muted-foreground short:mb-2"><span className="h-px flex-1 bg-linear-to-l from-transparent to-border" />أو<span className="h-px flex-1 bg-linear-to-r from-transparent to-border" /></div>
            <GoogleButton onClick={signInWithGoogle} loading={busy} />
            <button type="button" onClick={() => setMode(mode === "id" ? "email" : "id")} className="mt-3 w-full text-center text-xs text-primary underline">{mode === "id" ? "الدخول بالبريد الإلكتروني" : "الدخول بالمعرّف"}</button>
            <div className="mt-3 short:mt-1.5"><TermsNote /></div>
          </div>
        </div>
      ) : (
        <>
          <ReportButton className="absolute top-[max(1rem,env(safe-area-inset-top))] left-5 z-10 short:top-3 short:left-4" />
          <section className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
            <BrandLogo className="animate-rise h-[min(38dvh,20rem)]" />
            <h1 className="mt-1 text-5xl leading-tight tracking-wide short:text-4xl">
              <BrandName />
            </h1>
            <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-1.5 text-base text-muted-foreground short:text-sm">
              {tagline.map((word, i) => (
                <span key={word} className="animate-rise inline-block" style={{ animationDelay: (750 + i * 110) + "ms" }}>
                  {word}
                </span>
              ))}
            </p>
            <VoiceWave className="mt-2 short:mt-1.5" />
            <ul className="animate-rise mt-5 flex flex-wrap justify-center gap-2 short:hidden" style={{ animationDelay: "1500ms" }}>
              {highlights.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-1.5 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs font-medium text-foreground backdrop-blur-md">
                  <Icon aria-hidden="true" className="size-3.5 text-primary" />
                  {label}
                </li>
              ))}
            </ul>
          </section>
          <section className="animate-rise mt-4 flex shrink-0 flex-col gap-3 short:gap-2.5" style={{ animationDelay: "500ms" }}>
            <Button type="button" variant="royal" size="auth" className="short:h-12" onClick={() => setMode("id")}>
              <span aria-hidden="true" className="animate-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-linear-to-r from-transparent via-foreground/35 to-transparent" />
              تسجيل الدخول بالمعرّف
            </Button>
            <GoogleButton onClick={signInWithGoogle} loading={busy} />
            <div className="mt-2 short:mt-0.5"><TermsNote /></div>
          </section>
        </>
      )}
    </AuthShell>
  );
}

