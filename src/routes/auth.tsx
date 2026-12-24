import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";

import bg from "@/assets/bg.webp";
import icTrophy from "@/assets/ic-trophy.webp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuthUser } from "@/hooks/use-auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — غرف الصوت" },
      { name: "description", content: "سجّل الدخول لإنشاء غرفتك ونشر لحظاتك ومتابعة الغرف." },
      { property: "og:title", content: "تسجيل الدخول — غرف الصوت" },
      { property: "og:description", content: "سجّل الدخول لإنشاء غرفتك ونشر لحظاتك ومتابعة الغرف." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="!size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

const providerButton =
  "h-11 w-full gap-2.5 rounded-full border border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F] shadow-none hover:bg-[#F2F2F2] hover:text-[#1F1F1F]";

function AuthPage() {
  const { user } = useAuthUser();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = async (provider: "google" | "lovable") => {
    setBusy(true);
    setError(null);
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.redirected) return;
    setBusy(false);
    if (result.error) {
      setError("تعذّر تسجيل الدخول، حاول مرة أخرى.");
      return;
    }
    await navigate({ to: "/", search: { tab: "mine" }, replace: true });
  };

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const signInWithPassword = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: failed } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (failed) {
      setError("البريد أو كلمة المرور غير صحيحة.");
      return;
    }
    await navigate({ to: "/", search: { tab: "me" }, replace: true });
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
            <h1 className="text-center text-2xl font-extrabold text-ink">أهلًا بك</h1>
            {user ? (
              <>
                <p className="mt-2 text-center text-sm text-ink-soft">أنت مسجّل الدخول بالفعل.</p>
                <Link to="/" search={{ tab: "mine" }} className="btn-gold mt-5 grid h-11 w-full place-items-center rounded-full text-base">
                  الذهاب إلى غرفتي
                </Link>
              </>
            ) : (
              <>
                <p className="mt-2 text-center text-sm text-ink-soft">سجّل الدخول لإنشاء غرفتك ونشر لحظاتك ومتابعة الغرف.</p>
                <div className="mt-5 space-y-3">
                  <Button type="button" variant="outline" disabled={busy} onClick={() => signIn("google")} className={providerButton}>
                    <GoogleLogo />
                    المتابعة باستخدام Google
                  </Button>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => signIn("lovable")} className={providerButton}>
                    <LovableMark className="!size-[18px]" />
                    المتابعة باستخدام Lovable
                  </Button>
                </div>
                <p className="mt-4 text-center text-xs text-ink-soft">أو بالبريد وكلمة المرور</p>
                <form onSubmit={signInWithPassword} className="mt-3 space-y-2.5">
                  <Input
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="البريد الإلكتروني"
                    aria-label="البريد الإلكتروني"
                    className="h-11 rounded-full bg-surface px-4 text-base placeholder:text-end"
                  />
                  <Input
                    type="password"
                    dir="ltr"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="كلمة المرور"
                    aria-label="كلمة المرور"
                    className="h-11 rounded-full bg-surface px-4 text-base placeholder:text-end"
                  />
                  <button type="submit" disabled={busy} className="btn-gold h-11 w-full rounded-full text-base disabled:opacity-50">
                    دخول
                  </button>
                </form>
                {error ? (
                  <p role="alert" className="mt-3 text-center text-sm text-destructive">
                    {error}
                  </p>
                ) : null}
              </>
            )}
            <Link to="/" className="mt-4 block text-center text-sm text-teal underline-offset-4 hover:underline">
              العودة إلى الغرف
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
