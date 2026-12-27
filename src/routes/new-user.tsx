import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  Camera,
  Check,
  ChevronRight,
  Mars,
  Search,
  UserRound,
  Venus,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { AuthShell, BrandName } from "@/components/auth/AuthShell";
import { CountryFlag } from "@/components/auth/CountryFlag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { daysInMonth } from "@/lib/birthday";
import { searchCountries } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/new-user")({
  head: () => ({
    meta: [
      { title: "مستخدم جديد — Yaman Live" },
      {
        name: "description",
        content: "أكمل بياناتك في Yaman Live: الصورة، الاسم، تاريخ الميلاد، الجنس والدولة.",
      },
      { property: "og:title", content: "مستخدم جديد — Yaman Live" },
      {
        property: "og:description",
        content: "أكمل بياناتك في Yaman Live: الصورة، الاسم، تاريخ الميلاد، الجنس والدولة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewUser,
});

const MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 20;
const OLDEST_BIRTH_YEAR = 1940;

type Step = "profile" | "country";
type Gender = "male" | "female";

const fieldClass =
  "h-13 rounded-2xl border-royal-light/25 bg-background/60 text-base font-medium placeholder:font-normal placeholder:text-muted-foreground/80 focus-visible:border-royal-light focus-visible:ring-3 focus-visible:ring-royal-light/25 md:text-base short:h-11";

const triggerClass =
  "h-13 rounded-2xl border-royal-light/25 bg-background/60 px-3 text-sm font-medium focus:border-royal-light focus:ring-3 focus:ring-royal-light/25 data-placeholder:text-muted-foreground/80 short:h-11";

function NewUser() {
  const navigate = useNavigate();
  const { user } = useAuthUser();
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<Step>("profile");
  const [name, setName] = useState("");
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [gender, setGender] = useState<Gender | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo);
    };
  }, [photo]);

  const years = useMemo(() => {
    const latest = new Date().getFullYear();
    return Array.from({ length: latest - OLDEST_BIRTH_YEAR + 1 }, (_, i) => String(latest - i));
  }, []);
  const maxDay = daysInMonth(year, month);
  const days = Array.from({ length: maxDay }, (_, i) => String(i + 1));
  const dayValid = day !== "" && Number(day) <= maxDay;

  const trimmedName = name.trim();
  const profileReady =
    trimmedName.length >= MIN_NAME_LENGTH &&
    dayValid &&
    month !== "" &&
    year !== "" &&
    gender !== null;

  const matches = searchCountries(query);

  const onPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) setPhoto(URL.createObjectURL(file));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step === "profile" && profileReady) {
      setStep("country");
      return;
    }
    if (step !== "country" || !country || saving) return;
    if (!user) {
      toast.error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
      await navigate({ to: "/auth", replace: true });
      return;
    }

    setSaving(true);
    try {
      let avatarUrl: string | undefined;
      const imageFile = fileInput.current?.files?.[0];
      if (imageFile) {
        if (!imageFile.type.startsWith("image/") || imageFile.size > 5 * 1024 * 1024) {
          throw new Error("الصورة يجب أن تكون بصيغة صورة وحجمها لا يتجاوز 5 ميجابايت.");
        }
        const extension = imageFile.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        const path = user.id + "/avatar-" + Date.now() + "." + extension;
        const { error: uploadError } = await supabase.storage
          .from("imchat-avatars")
          .upload(path, imageFile, { upsert: true, contentType: imageFile.type });
        if (uploadError) throw uploadError;
        avatarUrl = supabase.storage.from("imchat-avatars").getPublicUrl(path).data.publicUrl;
      }

      const { data: existingProfile, error: readError } = await (supabase as any)
        .from("profiles")
        .select("metadata")
        .eq("id", user.id)
        .maybeSingle();
      if (readError) throw readError;

      const metadata = {
        ...(existingProfile?.metadata && typeof existingProfile.metadata === "object" ? existingProfile.metadata : {}),
        birthday: year + "-" + month.padStart(2, "0") + "-" + day.padStart(2, "0"),
        gender,
      };
      const profileUpdate: Record<string, unknown> = {
        display_name: trimmedName,
        name: trimmedName,
        country,
        metadata,
        setup_step: "complete",
        setup_complete: true,
        updated_at: new Date().toISOString(),
      };
      if (avatarUrl) {
        profileUpdate.avatar_url = avatarUrl;
        profileUpdate.avatar = avatarUrl;
      }

      const { data: updatedRows, error: updateError } = await (supabase as any)
        .from("profiles")
        .update(profileUpdate)
        .eq("id", user.id)
        .select("id");
      if (updateError) throw updateError;
      if (!updatedRows?.length) throw new Error("لم يتم العثور على ملف المستخدم لحفظ بياناته.");

      await navigate({ to: "/", replace: true });
    } catch (error) {
      console.error("[onboarding] Could not save profile", error);
      toast.error(error instanceof Error ? error.message : "تعذر حفظ بيانات الحساب.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthShell>
      <header className="flex h-10 shrink-0 items-center gap-3 short:h-8">
        {step === "profile" ? (
          <Button asChild variant="ghost" size="icon-lg" className="rounded-full">
            <Link to="/auth" aria-label="رجوع">
              <ChevronRight className="size-6" />
            </Link>
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon-lg"
            className="rounded-full"
            aria-label="رجوع"
            onClick={() => setStep("profile")}
          >
            <ChevronRight className="size-6" />
          </Button>
        )}
        <div
          role="progressbar"
          aria-label="خطوات إكمال البيانات"
          aria-valuemin={1}
          aria-valuemax={2}
          aria-valuenow={step === "profile" ? 1 : 2}
          className="flex flex-1 gap-1.5"
        >
          {[true, step === "country"].map((filled, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
              <span
                className={cn(
                  "bg-edge-flow block h-full origin-right rounded-full transition-transform duration-500",
                  filled ? "scale-x-100" : "scale-x-0",
                )}
              />
            </span>
          ))}
        </div>
        <span className="w-10 text-left text-xs font-bold text-muted-foreground" dir="ltr">
          {step === "profile" ? "1 / 2" : "2 / 2"}
        </span>
      </header>

      <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        {step === "profile" ? (
          <div key="profile" className="flex min-h-0 flex-1 flex-col">
            <div className="animate-rise mt-3 shrink-0 text-center short:mt-1.5">
              <h1 className="text-2xl font-extrabold short:text-xl">
                أهلاً بك في <BrandName className="text-3xl tracking-wide short:text-2xl" />
              </h1>
              <p className="mt-1 text-sm text-muted-foreground short:mt-0 short:text-xs">
                أكمل بياناتك عشان أصدقاءك يعرفوك
              </p>
            </div>

            <div className="flex min-h-0 flex-1 flex-col justify-evenly py-2 short:py-1">
              <div
                className="animate-rise flex shrink-0 flex-col items-center"
                style={{ animationDelay: "100ms" }}
              >
                <button
                  type="button"
                  aria-label="اختيار الصورة الرمزية"
                  onClick={() => fileInput.current?.click()}
                  className="group relative cursor-pointer rounded-full focus-visible:ring-3 focus-visible:ring-royal-light/50 focus-visible:outline-hidden"
                >
                  <span
                    aria-hidden="true"
                    className="animate-halo absolute -inset-4 rounded-full bg-accent/50 blur-2xl"
                  />
                  <span
                    aria-hidden="true"
                    className="animate-spin-slow bg-edge-flow absolute -inset-1 rounded-full"
                  />
                  <span className="relative flex size-[clamp(5.5rem,17dvh,8.5rem)] items-center justify-center overflow-hidden rounded-full bg-card">
                    {photo ? (
                      <img src={photo} alt="" className="size-full object-cover" />
                    ) : (
                      <UserRound
                        aria-hidden="true"
                        className="size-[42%] text-royal-light transition-transform group-hover:scale-110"
                      />
                    )}
                  </span>
                  <span className="bg-royal-gradient shadow-royal absolute bottom-0 left-0 flex size-9 items-center justify-center rounded-full border-2 border-background">
                    <Camera aria-hidden="true" className="size-4.5" />
                  </span>
                </button>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={onPhoto}
                />
                <p className="mt-3 text-xs font-bold text-royal-light short:mt-2">
                  {photo ? "اضغط لتغيير الصورة" : "اضغط لإضافة صورتك"}
                </p>
              </div>

              <div
                className="animate-rise bg-edge-flow shadow-panel shrink-0 rounded-3xl p-px"
                style={{ animationDelay: "200ms" }}
              >
                <div className="space-y-3.5 rounded-[calc(var(--radius-3xl)-1px)] bg-card/95 p-4 backdrop-blur-xl short:space-y-2 short:p-3">
                  <div className="space-y-1.5 short:space-y-1">
                    <Label htmlFor="nickname" className="text-sm font-bold short:text-xs">
                      الاسم المستعار
                    </Label>
                    <div className="relative">
                      <UserRound
                        aria-hidden="true"
                        className={cn(
                          "pointer-events-none absolute top-1/2 right-4 size-4.5 -translate-y-1/2 transition-colors",
                          trimmedName ? "text-royal-light" : "text-muted-foreground/70",
                        )}
                      />
                      <Input
                        id="nickname"
                        autoComplete="nickname"
                        maxLength={MAX_NAME_LENGTH}
                        placeholder="اكتب اسمك"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={`${fieldClass} pr-11 pl-16`}
                      />
                      <span
                        aria-hidden="true"
                        dir="ltr"
                        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-xs font-bold text-muted-foreground tabular-nums"
                      >
                        {name.length} / {MAX_NAME_LENGTH}
                      </span>
                    </div>
                  </div>

                  <fieldset className="space-y-1.5 short:space-y-1">
                    <legend className="mb-1.5 flex items-center gap-1.5 text-sm font-bold short:mb-1 short:text-xs">
                      <CalendarDays aria-hidden="true" className="size-4 text-royal-light" />
                      تاريخ الميلاد
                    </legend>
                    <div className="grid grid-cols-[1fr_1.35fr_1.15fr] gap-2">
                      <Select dir="rtl" value={dayValid ? day : ""} onValueChange={setDay}>
                        <SelectTrigger aria-label="اليوم" className={triggerClass}>
                          <SelectValue placeholder="اليوم" />
                        </SelectTrigger>
                        <SelectContent className="max-h-64">
                          {days.map((d) => (
                            <SelectItem key={d} value={d}>
                              {d}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select dir="rtl" value={month} onValueChange={setMonth}>
                        <SelectTrigger aria-label="الشهر" className={triggerClass}>
                          <SelectValue placeholder="الشهر" />
                        </SelectTrigger>
                        <SelectContent className="max-h-64">
                          {MONTHS.map((m, i) => (
                            <SelectItem key={m} value={String(i + 1)}>
                              {m}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select dir="rtl" value={year} onValueChange={setYear}>
                        <SelectTrigger aria-label="السنة" className={triggerClass}>
                          <SelectValue placeholder="السنة" />
                        </SelectTrigger>
                        <SelectContent className="max-h-64">
                          {years.map((y) => (
                            <SelectItem key={y} value={y}>
                              {y}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend className="mb-1.5 text-sm font-bold short:mb-1 short:text-xs">
                      الجنس
                    </legend>
                    <div role="radiogroup" aria-label="الجنس" className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { value: "male", label: "ذكر", Icon: Mars },
                          { value: "female", label: "أنثى", Icon: Venus },
                        ] as const
                      ).map(({ value, label, Icon }) => {
                        const selected = gender === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setGender(value)}
                            className={cn(
                              "flex h-14 cursor-pointer items-center justify-center gap-2.5 rounded-2xl border text-base font-bold transition-all duration-300 focus-visible:ring-3 focus-visible:ring-royal-light/40 focus-visible:outline-hidden active:scale-[0.97] short:h-11",
                              selected
                                ? "bg-royal-gradient shadow-royal border-royal-light/60 text-foreground"
                                : "border-royal-light/25 bg-background/60 text-muted-foreground",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                "flex size-8 items-center justify-center rounded-full transition-all duration-300 short:size-7",
                                selected ? "scale-110 bg-foreground/20" : "bg-royal-light/10",
                              )}
                            >
                              <Icon className="size-4.5" />
                            </span>
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              variant="royal"
              size="auth"
              className="shrink-0 short:h-12"
              disabled={!profileReady}
            >
              التالي
            </Button>
          </div>
        ) : (
          <div key="country" className="flex min-h-0 flex-1 flex-col">
            <div className="animate-rise mt-3 shrink-0 text-center short:mt-1.5">
              <h1 className="text-2xl font-extrabold short:text-xl">اختر دولتك</h1>
              <p className="mt-1 text-sm text-muted-foreground short:mt-0 short:text-xs">
                هنعرّفك على غرف وأصدقاء من بلدك
              </p>
            </div>

            <div
              className="animate-rise relative mt-4 shrink-0 short:mt-2.5"
              style={{ animationDelay: "100ms" }}
            >
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-4 size-4.5 -translate-y-1/2 text-royal-light"
              />
              <Input
                aria-label="ابحث عن دولتك"
                placeholder="ابحث عن دولتك"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={`${fieldClass} bg-card/80 pr-11 pl-12`}
              />
              {query && (
                <button
                  type="button"
                  aria-label="مسح البحث"
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 left-2.5 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-foreground/10 text-muted-foreground"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              )}
            </div>

            <div
              className="animate-rise mt-3 flex shrink-0 items-center justify-between px-1 text-xs font-bold text-muted-foreground short:mt-2"
              style={{ animationDelay: "160ms" }}
            >
              <span>{query.trim() ? "نتائج البحث" : "كل الدول"}</span>
              <span className="rounded-full bg-royal-light/15 px-2.5 py-0.5 text-royal-light tabular-nums">
                {matches.length}
              </span>
            </div>

            <ul
              role="radiogroup"
              aria-label="الدولة"
              className="mt-2 min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-0.5 pt-0.5 pb-8"
              style={{
                maskImage: "linear-gradient(to bottom, black calc(100% - 2.5rem), transparent)",
              }}
            >
              {matches.map((c, i) => {
                const selected = country === c.code;
                return (
                  <li
                    key={c.code}
                    className="animate-rise"
                    style={{ animationDelay: `${200 + Math.min(i, 10) * 40}ms` }}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={c.name}
                      onClick={() => setCountry(c.code)}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border px-3.5 py-2.5 text-right transition-all duration-300 focus-visible:ring-3 focus-visible:ring-royal-light/40 focus-visible:outline-hidden active:scale-[0.98] short:py-2",
                        selected
                          ? "bg-royal-gradient shadow-royal border-royal-light/60"
                          : "border-royal-light/15 bg-card/75 hover:border-royal-light/40",
                      )}
                    >
                      <CountryFlag
                        code={c.code}
                        className={cn(
                          "h-7 transition-transform duration-300",
                          selected && "scale-110",
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base leading-6 font-bold">
                          {c.name}
                        </span>
                        <span
                          dir="ltr"
                          className={cn(
                            "block truncate text-right text-xs leading-4",
                            selected ? "text-foreground/80" : "text-muted-foreground",
                          )}
                        >
                          {c.en}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-full border transition-all duration-300",
                          selected
                            ? "scale-110 border-foreground bg-foreground text-accent"
                            : "border-royal-light/40",
                        )}
                      >
                        {selected && <Check className="size-4" strokeWidth={3} />}
                      </span>
                    </button>
                  </li>
                );
              })}
              {matches.length === 0 && (
                <li className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
                  <Search aria-hidden="true" className="size-7 text-royal-light/60" />
                  مفيش دولة بالاسم ده
                </li>
              )}
            </ul>

            <Button
              type="submit"
              variant="royal"
              size="auth"
              className="shrink-0 short:h-12"
              disabled={!country || saving}
            >
              {saving ? "جارٍ حفظ بياناتك…" : "إنهاء"}
            </Button>
          </div>
        )}
      </form>
    </AuthShell>
  );
}
