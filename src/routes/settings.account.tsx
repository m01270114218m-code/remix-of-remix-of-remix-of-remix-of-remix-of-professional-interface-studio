import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, Copy, Fingerprint, KeyRound, ShieldCheck } from "lucide-react";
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
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const used = [...new Set((user?.identities ?? []).map((i) => i.provider))];
  const main = user?.app_metadata.provider;
  const providers = used.length > 0 ? used : main ? [main] : [];

  const saveIdPassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError(null);
    if (!profile.data?.uid) {
      setPasswordError("تعذّر العثور على رقم ID الخاص بحسابك. حدّث الصفحة وحاول مجدداً.");
      return;
    }
    if (password.length < 8 || password.length > 72) {
      setPasswordError("اكتب كلمة مرور من 8 إلى 72 حرفًا.");
      return;
    }
    if (password !== confirmPassword) {
      setPasswordError("كلمتا المرور غير متطابقتين.");
      return;
    }
    setSaving(true);
    try {
      // ID password is stored in its dedicated verifier only. Do not change the
      // user's existing Supabase/email/Google password when setting an ID password.
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (sessionData.session?.user.id !== userId) throw new Error("انتهت جلسة الحساب قبل حفظ ربط ID. سجّل الدخول مجدداً.");
      const { data: saved, error: saveError } = await supabase.rpc("save_my_id_password", { p_password: password });
      if (saveError) throw saveError;
      const confirmed = (value: unknown): boolean => {
        if (value === true) return true;
        if (Array.isArray(value)) return value.some(confirmed);
        if (value && typeof value === "object") return Object.values(value as Record<string, unknown>).some(confirmed);
        return false;
      };
      if (!confirmed(saved)) throw new Error("قاعدة البيانات لم تؤكد حفظ / تغيير كلمة مرور ID.");
      // The database function returns true only after the bcrypt verifier is stored.
      setPassword("");
      setConfirmPassword("");
      toast.success("تم ربط كلمة المرور برقم ID بنجاح");
    } catch (cause) {
      const errorText = (value: unknown): string => {
        if (typeof value === "string" && value.trim()) return value.trim();
        if (value instanceof Error && value.message) return value.message;
        if (value && typeof value === "object") {
          const record = value as Record<string, unknown>;
          for (const key of ["message", "details", "hint", "error"]) {
            const nested = record[key];
            if (typeof nested === "string" && nested.trim()) return nested.trim();
            if (nested && typeof nested === "object") {
              const nestedText = errorText(nested);
              if (nestedText) return nestedText;
            }
          }
          if (typeof record.code === "string") return "رمز الخطأ: " + record.code;
        }
        return "حدث خطأ غير معروف أثناء الحفظ.";
      };
      const message = errorText(cause);
      const normalized = message.toLowerCase();
      setPasswordError(normalized.includes("session") || normalized.includes("authentication required") ? "انتهت الجلسة. سجّل الدخول مجدداً ثم حاول." : normalized.includes("password must") ? "كلمة المرور يجب أن تكون من 8 إلى 72 حرفًا." : "تعذّر حفظ كلمة مرور ID: " + message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <Link to="/profile/$userId" params={{ userId }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 bg-surface px-4 py-3.5">
        <img src={profile.data?.avatar_url ?? mask} alt="" referrerPolicy="no-referrer" className="size-14 rounded-full object-cover ring-2 ring-gold" />
        <span className="min-w-0">
          <span className="block truncate text-base font-bold">{profile.data?.display_name ?? "…"}</span>
          {profile.data?.uid ? (
            <span className="block text-[13px] text-ink-soft" dir="ltr" style={{ textAlign: "right" }}>
              ID: {profile.data.uid}
            </span>
          ) : null}
        </span>
        <ChevronLeft className="size-5 text-ink-soft/50" />
      </Link>

      <dl className="bg-surface px-4 py-3.5">
        <dt className="text-[13px] text-ink-soft">البريد الإلكتروني</dt>
        <dd className="truncate text-[15px]" dir="ltr" style={{ textAlign: "right" }}>
          {user?.email ?? "—"}
        </dd>
      </dl>

      <section aria-label="طرق تسجيل الدخول">
        <h2 className="px-4 pb-1.5 pt-3 text-[13px] text-ink-soft">طرق تسجيل الدخول المربوطة</h2>
        <ul className="divide-y divide-page bg-surface">
          {providers.map((p) => (
            <li key={p} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-[15px]">
              <span className="truncate">{providerName(p)}</span>
              <span className="flex items-center gap-1 text-[13px] font-bold text-teal">
                <Check className="size-4" strokeWidth={3} />
                مربوط
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="overflow-hidden rounded-2xl border border-chip-border/70 bg-surface shadow-[var(--shadow-card)]" aria-label="ربط الدخول عبر ID">
        <div className="flex items-center gap-3 border-b border-chip-border/60 bg-teal-deep px-4 py-4 text-gold-light">
          <span className="grid size-11 place-items-center rounded-xl bg-white/10"><Fingerprint className="size-6" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-extrabold">الدخول عبر ID</span>
            <span className="block text-xs text-white/75">اعرض رقم ID وعيّن أو غيّر كلمة المرور الخاصة به</span>
          </span>
          <ShieldCheck className="size-5 text-gold" />
        </div>
        <form onSubmit={saveIdPassword} className="space-y-3 p-4">
          <div className="flex items-center gap-3 rounded-xl border border-teal/15 bg-page/70 px-3 py-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal/10 text-teal"><Fingerprint className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-ink-soft">رقم ID المرتبط بحسابك</span>
              <span className="mt-1 block truncate text-lg font-black tracking-wider text-teal" dir="ltr">{profile.data?.uid ?? "جارٍ تحميل الرقم…"}</span>
            </span>
            <button
              type="button"
              disabled={!profile.data?.uid}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(String(profile.data?.uid ?? ""));
                  setCopiedId(true);
                  window.setTimeout(() => setCopiedId(false), 1800);
                  toast.success("تم نسخ رقم ID");
                } catch {
                  toast.error("تعذّر نسخ الرقم على هذا الجهاز");
                }
              }}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-teal/25 px-3 text-xs font-bold text-teal disabled:opacity-40"
            >
              {copiedId ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copiedId ? "تم النسخ" : "نسخ"}
            </button>
          </div>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-ink">كلمة مرور الدخول بالـ ID</span>
            <Input type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={72} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8 أحرف على الأقل" className="h-12 rounded-xl bg-page px-4 text-base placeholder:text-end" />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-ink">تأكيد كلمة المرور</span>
            <Input type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={72} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="أعد كتابة كلمة المرور" className="h-12 rounded-xl bg-page px-4 text-base placeholder:text-end" />
          </label>
          {passwordError ? <p role="alert" className="text-sm text-destructive">{passwordError}</p> : null}
          <button type="submit" disabled={saving || !profile.data?.uid} className="btn-gold flex h-12 w-full items-center justify-center gap-2 rounded-xl text-base font-extrabold disabled:opacity-50">
            <KeyRound className="size-4" />
            {saving ? "جارٍ حفظ الربط…" : "حفظ كلمة مرور ID"}
          </button>
          <p className="text-center text-xs leading-5 text-ink-soft">بعد الحفظ يمكنك تسجيل الدخول إلى الحساب نفسه باستخدام رقم ID وكلمة المرور، دون إنشاء حساب جديد.</p>
        </form>
      </section>
    </div>
  );
}
