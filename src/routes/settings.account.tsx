import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, Copy, Fingerprint, KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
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
  const used = [...new Set((user?.identities ?? []).map((i) => i.provider))];
  const main = user?.app_metadata.provider;
  const providers = used.length > 0 ? used : main ? [main] : [];
  const hasPassword = passwordStatus.data === true;

  const saveIdPassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError(null);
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

      <section className="overflow-hidden rounded-3xl border border-chip-border/70 bg-surface shadow-[var(--shadow-card)]" aria-label="إعداد الدخول بالمعرّف">
        <div className="flex items-center gap-3 border-b border-chip-border/60 bg-teal-deep px-4 py-4 text-gold-light">
          <span className="grid size-11 place-items-center rounded-2xl bg-white/10"><Fingerprint className="size-6" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold">تسجيل الدخول بالمعرّف</span>
            <span className="block text-xs font-normal text-white/80">{hasPassword ? "يمكنك تغيير كلمة المرور بعد تأكيد القديمة" : "عيّن كلمة مرور لأول مرة لاستخدام رقم ID في الدخول"}</span>
          </span>
          <ShieldCheck className="size-5 text-gold" />
        </div>

        <form onSubmit={saveIdPassword} className="space-y-3.5 p-4">
          <div className="flex items-center gap-3 rounded-2xl border border-teal/15 bg-page/70 px-3 py-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal/10 text-teal"><Fingerprint className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-ink-soft">رقم ID الخاص بحسابك</span>
              <span className="mt-1 block truncate text-lg font-semibold tracking-wider text-teal" dir="ltr">{profile.data?.uid ?? "جارٍ تحميل الرقم…"}</span>
            </span>
            <button type="button" disabled={!profile.data?.uid} onClick={async () => {
              try {
                await navigator.clipboard.writeText(String(profile.data?.uid ?? ""));
                setCopiedId(true);
                window.setTimeout(() => setCopiedId(false), 1800);
                toast.success("تم نسخ رقم ID");
              } catch { toast.error("تعذّر نسخ الرقم على هذا الجهاز"); }
            }} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-teal/25 px-3 text-xs font-semibold text-teal disabled:opacity-40">
              {copiedId ? <Check className="size-4" /> : <Copy className="size-4" />}{copiedId ? "تم النسخ" : "نسخ"}
            </button>
          </div>

          {hasPassword ? (
            <label className="block space-y-1.5">
              <span className="flex items-center gap-2 text-sm font-medium text-ink"><LockKeyhole className="size-4 text-teal" />كلمة المرور القديمة</span>
              <Input type="password" dir="ltr" autoComplete="current-password" maxLength={72} required value={oldPassword} onChange={(event) => setOldPassword(event.target.value)} placeholder="أدخل كلمة المرور الحالية" className="h-12 rounded-2xl border-chip-border bg-page px-4 text-base placeholder:text-end" />
            </label>
          ) : null}

          <label className="block space-y-1.5">
            <span className="flex items-center gap-2 text-sm font-medium text-ink"><KeyRound className="size-4 text-teal" />{hasPassword ? "كلمة المرور الجديدة" : "تعيين كلمة المرور"}</span>
            <Input type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={72} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8 أحرف على الأقل" className="h-12 rounded-2xl border-chip-border bg-page px-4 text-base placeholder:text-end" />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-ink">تأكيد كلمة المرور الجديدة</span>
            <Input type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={72} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="أعد كتابة كلمة المرور" className="h-12 rounded-2xl border-chip-border bg-page px-4 text-base placeholder:text-end" />
          </label>
          {passwordError ? <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{passwordError}</p> : null}
          <button type="submit" disabled={saving || passwordStatus.isLoading || !profile.data?.uid} className="btn-gold flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-base font-semibold disabled:opacity-50">
            <KeyRound className="size-4" />
            {saving ? "جارٍ الحفظ…" : hasPassword ? "تأكيد وتغيير كلمة المرور" : "تعيين كلمة المرور"}
          </button>
          <p className="text-center text-xs leading-5 text-ink-soft">تُستخدم كلمة المرور هذه للدخول إلى حسابك نفسه برقم ID. لا تؤثر على كلمة مرور Google أو البريد الإلكتروني.</p>
        </form>
      </section>
    </div>
  );
}
