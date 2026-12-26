import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Fingerprint, Mail } from "lucide-react";

import bg from "@/assets/bg.webp";
import icTrophy from "@/assets/ic-trophy.webp";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { AUTH_KEY, useAuthUser } from "@/hooks/use-auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — الوحدة العربية" },
      { name: "description", content: "سجّل الدخول إلى حسابك في الوحدة العربية." },
      { property: "og:title", content: "تسجيل الدخول — الوحدة العربية" },
      { property: "og:description", content: "سجّل الدخول إلى حسابك في الوحدة العربية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function normalizeAccountId(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[^0-9]/g, "");
}

function AuthPage() {
  const { user } = useAuthUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"email" | "id">("email");
  const [email, setEmail] = useState("");
  const [publicId, setPublicId] = useState("");
  const [password, setPassword] = useState("");

  const signInWithGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      const { error: failed } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin, queryParams: { prompt: "select_account" } },
      });
      if (failed) setError("تعذّر تسجيل الدخول بحساب Google: " + failed.message);
    } catch (cause) {
      setError(cause instanceof Error ? "تعذّر الاتصال بخدمة Google: " + cause.message : "تعذّر الاتصال بخدمة Google.");
    } finally {
      setBusy(false);
    }
  };

  const signIn = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      let loginEmail = email.trim().toLowerCase();
      if (mode === "id") {
        const normalizedId = normalizeAccountId(publicId);
        if (!normalizedId || normalizedId.length > 20) {
          setError("أدخل رقم ID صحيحًا بالأرقام فقط.");
          return;
        }
        const { data: verifiedEmail, error: verifyError } = await supabase.rpc("verify_id_password", {
          p_uid: normalizeAccountId(publicId),
          p_password: password,
        });
        if (verifyError) throw verifyError;
        if (!verifiedEmail) {
          setError("رقم ID أو كلمة المرور غير صحيحة. تحقق من البيانات وحاول مجدداً.");
          return;
        }
        if (typeof verifiedEmail !== "string" || !verifiedEmail.trim()) {
          setError("تعذّر ربط رقم ID بالبريد المسجل لهذا الحساب. راجع إعدادات ربط الحساب.");
          return;
        }
        loginEmail = verifiedEmail.trim().toLowerCase();
      }
      const { data, error: failed } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      if (failed) {
        const message = failed.message.toLowerCase();
        if (message.includes("invalid login credentials")) {
          setError(mode === "id" ? "رقم ID أو كلمة المرور غير صحيحة." : "كلمة المرور غير صحيحة لهذا البريد. تأكد من كلمة المرور أو أعد تعيينها.");
        } else if (message.includes("email not confirmed")) {
          setError("البريد الإلكتروني غير مؤكد. راجع رسالة التأكيد.");
        } else {
          setError("تعذّر تسجيل الدخول: " + failed.message);
        }
        return;
      }
      if (!data.user) {
        setError("لم يتم إرجاع حساب من خدمة تسجيل الدخول. حاول مرة أخرى.");
        return;
      }
      queryClient.setQueryData(AUTH_KEY, data.user);
      await navigate({ to: "/", replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? "تعذّر الاتصال بخدمة تسجيل الدخول: " + cause.message : "تعذّر الاتصال بخدمة تسجيل الدخول.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-stage">
      <main className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-mint font-sans text-ink">
        <div className="absolute inset-x-0 top-0 h-[55%] overflow-hidden">
          <img src={bg} alt="" fetchPriority="high" className="size-full object-cover object-top" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-mint to-transparent" />
        </div>
        <div className="relative flex flex-1 flex-col items-center justify-end px-6 pb-[calc(env(safe-area-inset-bottom)+2.5rem)] pt-[calc(env(safe-area-inset-top)+3rem)]">
          <img src={icTrophy} alt="" className="mb-auto mt-6 w-32 drop-shadow-xl" />
          <div className="w-full rounded-3xl bg-surface p-6 shadow-[var(--shadow-card)] ring-1 ring-chip-border/60">
            <h1 className="text-center text-2xl font-extrabold text-ink">الوحدة العربية</h1>
            {user ? (
              <>
                <p className="mt-2 text-center text-sm text-ink-soft">أنت مسجّل الدخول بالفعل.</p>
                <Link to="/" search={{ tab: "mine" }} className="btn-gold mt-5 grid h-11 w-full place-items-center rounded-full text-base">الذهاب إلى غرفتي</Link>
              </>
            ) : (
              <>
                <p className="mt-2 text-center text-sm text-ink-soft">اختر طريقة الدخول إلى حسابك.</p>
                <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl bg-page p-1.5">
                  <button type="button" onClick={() => { setMode("email"); setError(null); }} className={`flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${mode === "email" ? "bg-surface text-teal shadow-sm" : "text-ink-soft"}`}>
                    <Mail className="size-4" /> البريد الإلكتروني
                  </button>
                  <button type="button" onClick={() => { setMode("id"); setError(null); }} className={`flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${mode === "id" ? "bg-surface text-teal shadow-sm" : "text-ink-soft"}`}>
                    <Fingerprint className="size-4" /> الدخول عبر ID
                  </button>
                </div>
                <form onSubmit={signIn} className="mt-4 space-y-2.5">
                  {mode === "email" ? (
                    <Input type="email" dir="ltr" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="البريد الإلكتروني المسجل" aria-label="البريد الإلكتروني" className="h-11 rounded-full bg-surface px-4 text-base placeholder:text-end" />
                  ) : (
                    <Input type="text" inputMode="numeric" dir="ltr" autoComplete="username" required value={publicId} onChange={(event) => setPublicId(normalizeAccountId(event.target.value))} placeholder="رقم ID الخاص بك" aria-label="رقم ID" className="h-11 rounded-full bg-surface px-4 text-base placeholder:text-end" />
                  )}
                  <Input type="password" dir="ltr" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="كلمة المرور" aria-label="كلمة المرور" className="h-11 rounded-full bg-surface px-4 text-base placeholder:text-end" />
                  <button type="submit" disabled={busy} className="btn-gold h-11 w-full rounded-full text-base disabled:opacity-50">
                    {busy ? "جارٍ التحقق…" : mode === "id" ? "دخول إلى حسابي" : "تسجيل الدخول"}
                  </button>
                </form>
                {error ? <p role="alert" className="mt-3 text-center text-sm text-destructive">{error}</p> : null}
                <div className="my-4 flex items-center gap-3 text-xs text-ink-soft">
                  <span className="h-px flex-1 bg-chip-border" /><span>أو</span><span className="h-px flex-1 bg-chip-border" />
                </div>
                <button type="button" onClick={signInWithGoogle} disabled={busy} className="flex h-11 w-full items-center justify-center gap-3 rounded-full border border-chip-border bg-surface text-base font-bold text-ink disabled:opacity-50">
                  <span className="grid size-6 place-items-center rounded-full border border-chip-border font-black text-[#4285F4]" aria-hidden>G</span>
                  {busy ? "جارٍ الاتصال…" : "المتابعة باستخدام Google"}
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
