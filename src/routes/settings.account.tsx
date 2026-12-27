import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronLeft, Copy, Eye, EyeOff, KeyRound, LockKeyhole } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

import mask from "@/assets/mask.webp";
import { Input } from "@/components/ui/input";
import { SettingsScreen, SignInGate } from "@/components/rooms/settings-screen";
import { useAuthUser } from "@/hooks/use-auth";
import { screenHead } from "@/lib/head";
import { fetchProfile, keys } from "@/lib/rooms-data";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/settings/account")({
  head: () => screenHead("رقم ID وكلمة المرور", "عرض رقم ID وتعيين أو تغيير كلمة مرور الدخول به."),
  component: () => (
    <SettingsScreen title="رقم ID وكلمة المرور">
      <SignInGate>{(userId) => <Account userId={userId} />}</SignInGate>
    </SettingsScreen>
  ),
});

const accountInputClass =
  "h-14 rounded-2xl border-royal-light/25 bg-background/60 pr-[4.25rem] pl-4 text-right text-base font-medium placeholder:font-normal placeholder:text-muted-foreground/80 focus-visible:border-royal-light focus-visible:ring-3 focus-visible:ring-royal-light/25 md:text-base";

function AccountField({
  id,
  label,
  icon,
  trailing,
  children,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={id} className="sr-only">{label}</Label>
      <div className="group relative">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center gap-3 text-royal-light/80 transition-colors group-focus-within:text-foreground">
          <span className="flex w-6 justify-center text-sm font-extrabold tracking-wider [&_svg]:size-[1.125rem]">{icon}</span>
          <span className="h-5 w-px bg-royal-light/35" />
        </span>
        {children}
        {trailing}
      </div>
    </div>
  );
}

function providerName(provider: string): string {
  if (provider === "google") return "Google";
  if (provider === "email") return "البريد الإلكتروني";
  if (provider.includes("lovable")) return "Lovable";
  return provider;
}

function Account({ userId }: { userId: string }) {
  const { user } = useAuthUser();
  const profile = useQuery({ queryKey: keys.profile(userId), queryFn: () => fetchProfile(userId) });
  const passwordStatus = useQuery({
    queryKey: ["my-id-password-status", userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_id_password_is_set");
      if (error) throw error;
      return data === true;
    },
    staleTime: 0,
  });
  const [oldPassword, setOldPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [idPasswordOpen, setIdPasswordOpen] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const used = [...new Set((user?.identities ?? []).map((i) => i.provider))];
  const main = user?.app_metadata.provider;
  const providers = used.length > 0 ? used : main ? [main] : [];
  const hasPassword = passwordStatus.data === true;
  const passwordStatusReady = !passwordStatus.isLoading && !passwordStatus.error && typeof passwordStatus.data === "boolean";

  const saveIdPassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError(null);
    if (!passwordStatusReady) {
      setPasswordError("تعذّر التحقق من حالة كلمة مرور ID. حدّث الصفحة ثم حاول مجدداً.");
      return;
    }
    if (!profile.data?.uid) {
      setPasswordError("تعذّر العثور على رقم ID الخاص بحسابك. حدّث الصفحة وحاول مجدداً.");
      return;
    }
    if (hasPassword && !oldPassword) {
      setPasswordError("أدخل كلمة المرور القديمة أولاً.");
      return;
    }
    if (password.length < 8 || password.length > 72) {
      setPasswordError("اكتب كلمة مرور جديدة من 8 إلى 72 حرفًا.");
      return;
    }
    if (password !== confirmPassword) {
      setPasswordError("كلمتا المرور الجديدتان غير متطابقتين.");
      return;
    }
    setSaving(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (sessionData.session?.user.id !== userId) throw new Error("انتهت جلسة الحساب. سجّل الدخول مجدداً.");
      const { data, error } = await supabase.rpc("update_my_id_password", {
        p_old_password: hasPassword ? oldPassword : null,
        p_new_password: password,
      });
      if (error) throw error;
      if (data !== true) throw new Error(hasPassword ? "كلمة المرور القديمة غير صحيحة." : "تعذّر حفظ كلمة المرور.");
      setOldPassword("");
      setPassword("");
      setConfirmPassword("");
      await passwordStatus.refetch();
      toast.success(hasPassword ? "تم تغيير كلمة مرور ID بنجاح" : "تم تعيين كلمة مرور ID بنجاح");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "حدث خطأ أثناء حفظ كلمة المرور.";
      const normalized = message.toLowerCase();
      setPasswordError(
        normalized.includes("old password") || normalized.includes("invalid current")
          ? "كلمة المرور القديمة غير صحيحة."
          : normalized.includes("session") || normalized.includes("authentication required")
            ? "انتهت الجلسة. سجّل الدخول مجدداً ثم حاول."
            : normalized.includes("password must")
              ? "كلمة المرور الجديدة يجب أن تكون من 8 إلى 72 حرفًا."
              : "تعذّر حفظ كلمة مرور ID: " + message,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <Link to="/profile/$userId" params={{ userId }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 bg-surface px-4 py-3.5">
        <img src={profile.data?.avatar_url ?? mask} alt="" referrerPolicy="no-referrer" className="size-14 rounded-full object-cover ring-2 ring-gold" />
        <span className="min-w-0">
          <span className="block truncate text-base font-semibold">{profile.data?.display_name ?? "…"}</span>
          {profile.data?.uid ? <span className="block text-[13px] text-ink-soft" dir="ltr" style={{ textAlign: "right" }}>ID: {profile.data.uid}</span> : null}
        </span>
        <ChevronLeft className="size-5 text-ink-soft/50" />
      </Link>

      <dl className="bg-surface px-4 py-3.5">
        <dt className="text-[13px] text-ink-soft">البريد الإلكتروني</dt>
        <dd className="truncate text-[15px]" dir="ltr" style={{ textAlign: "right" }}>{user?.email ?? "—"}</dd>
      </dl>

      <section aria-label="طرق تسجيل الدخول">
        <h2 className="px-4 pb-1.5 pt-3 text-[13px] text-ink-soft">طرق تسجيل الدخول المربوطة</h2>
        <ul className="divide-y divide-page bg-surface">
          {providers.map((p) => (
            <li key={p} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-[15px]">
              <span className="truncate">{providerName(p)}</span>
              <span className="flex items-center gap-1 text-[13px] font-semibold text-teal"><Check className="size-4" strokeWidth={3} />مربوط</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 overflow-hidden rounded-3xl bg-edge-flow p-px shadow-panel" aria-label="إعداد الدخول بالمعرّف">
        <button type="button" aria-expanded={idPasswordOpen} onClick={() => setIdPasswordOpen((open) => !open)} className="flex min-h-14 w-full items-center justify-between rounded-[calc(var(--radius-3xl)-1px)] bg-card/95 px-5 py-3 text-right backdrop-blur-xl">
          <span className="min-w-0">
            <span className="block text-base font-semibold">تسجيل الدخول بالمعرّف وكلمة المرور</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">{hasPassword ? "كلمة مرور ID مفعّلة — اضغط للتغيير" : "اضغط لتعيين كلمة مرور لحسابك"}</span>
          </span>
          <ChevronDown className={`size-5 shrink-0 transition-transform ${idPasswordOpen ? "rotate-180" : ""}`} />
        </button>
        {idPasswordOpen ? <div className="animate-rise border-t border-white/10 bg-card/95 p-5 backdrop-blur-xl">
        <form
          onSubmit={saveIdPassword}
          noValidate
          className="rounded-[calc(var(--radius-3xl)-1px)] bg-card/95 p-5 backdrop-blur-xl"
        >
          <div className="mb-4 text-center">
            <h2 className="text-lg font-extrabold leading-tight">تسجيل الدخول بالمعرّف</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {hasPassword ? "أدخل كلمة المرور القديمة ثم عيّن كلمة مرور جديدة" : "عيّن كلمة مرور لحسابك لتسجيل الدخول باستخدام رقم ID"}
            </p>
          </div>

          <div className="space-y-3">
            {passwordStatus.error ? <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">تعذّر التحقق من حالة كلمة مرور ID. حدّث الصفحة وحاول مجدداً.</p> : null}
            <AccountField id="account-id" label="المعرّف (ID)" icon="ID" trailing={
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full text-muted-foreground"
                aria-label="نسخ رقم ID"
                disabled={!profile.data?.uid}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(String(profile.data?.uid ?? ""));
                    setCopiedId(true);
                    window.setTimeout(() => setCopiedId(false), 1800);
                    toast.success("تم نسخ رقم ID");
                  } catch { toast.error("تعذّر نسخ الرقم على هذا الجهاز"); }
                }}
              >
                {copiedId ? <Check className="size-5" /> : <Copy className="size-5" />}
              </Button>
            }>
              <Input
                id="account-id"
                dir="ltr"
                inputMode="numeric"
                autoComplete="username"
                readOnly
                value={profile.data?.uid ?? ""}
                placeholder="جارٍ تحميل رقم ID"
                className={accountInputClass + " tracking-widest"}
              />
            </AccountField>

            {hasPassword ? (
              <AccountField id="account-old-password" label="كلمة المرور القديمة" icon={<LockKeyhole />} trailing={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full text-muted-foreground"
                  aria-label={showPasswords ? "إخفاء كلمات المرور" : "إظهار كلمات المرور"}
                  onClick={() => setShowPasswords((value) => !value)}
                >
                  {showPasswords ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </Button>
              }>
                <Input
                  id="account-old-password"
                  dir="ltr"
                  type={showPasswords ? "text" : "password"}
                  autoComplete="current-password"
                  maxLength={72}
                  required
                  value={oldPassword}
                  onChange={(event) => setOldPassword(event.target.value)}
                  placeholder="أدخل كلمة المرور القديمة"
                  className={accountInputClass + " pl-14"}
                />
              </AccountField>
            ) : null}

            <AccountField id="account-new-password" label={hasPassword ? "كلمة المرور الجديدة" : "كلمة المرور"} icon={<LockKeyhole />} trailing={
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full text-muted-foreground"
                aria-label={showPasswords ? "إخفاء كلمات المرور" : "إظهار كلمات المرور"}
                onClick={() => setShowPasswords((value) => !value)}
              >
                {showPasswords ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </Button>
            }>
              <Input
                id="account-new-password"
                dir="ltr"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="8 أحرف على الأقل"
                className={accountInputClass + " pl-14"}
              />
            </AccountField>

            <AccountField id="account-confirm-password" label="تأكيد كلمة المرور الجديدة" icon={<LockKeyhole />}>
              <Input
                id="account-confirm-password"
                dir="ltr"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="أعد كتابة كلمة المرور"
                className={accountInputClass}
              />
            </AccountField>
          </div>

          {passwordError ? <p role="alert" className="mt-3 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">{passwordError}</p> : null}

          <Button
            type="submit"
            variant="royal"
            size="auth"
            className="mt-4"
            disabled={saving || !passwordStatusReady || !profile.data?.uid || (hasPassword && !oldPassword) || password.length < 8 || password !== confirmPassword}
          >
            {saving ? "جارٍ الحفظ…" : hasPassword ? "تأكيد وتغيير كلمة المرور" : "تعيين كلمة المرور"}
          </Button>

          <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">
            {hasPassword ? "تغيير كلمة مرور ID لا يغيّر كلمة مرور Google أو البريد الإلكتروني." : "بعد التعيين يمكنك تسجيل الدخول إلى الحساب نفسه باستخدام رقم ID وكلمة المرور."}
          </p>
        </form>
        </div> : null}
      </section>
    </div>
  );
}
