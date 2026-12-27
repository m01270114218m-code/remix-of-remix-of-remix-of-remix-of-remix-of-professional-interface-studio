import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Eye, EyeOff, Info, LockKeyhole } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import {
  AuthShell,
  BrandLogo,
  BrandName,
  TermsNote,
} from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/id-login")({
  head: () => ({
    meta: [
      { title: "الدخول بالمعرّف — Yaman Live" },
      { name: "description", content: "ادخل المعرّف (ID) وكلمة المرور لتسجيل الدخول إلى Yaman Live." },
      { property: "og:title", content: "الدخول بالمعرّف — Yaman Live" },
      {
        property: "og:description",
        content: "ادخل المعرّف (ID) وكلمة المرور لتسجيل الدخول إلى Yaman Live.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: IdLogin,
});

const MIN_ID_LENGTH = 4;
const MIN_PASSWORD_LENGTH = 6;

/** One input row: icon on the leading side, the field, and an optional control on the trailing side. */
function Field({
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
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <div className="group relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-4 flex items-center gap-3 text-royal-light/80 transition-colors group-focus-within:text-foreground"
        >
          <span className="flex w-6 justify-center text-sm font-extrabold tracking-wider [&_svg]:size-[1.125rem]">
            {icon}
          </span>
          <span className="h-5 w-px bg-royal-light/35" />
        </span>
        {children}
        {trailing}
      </div>
    </div>
  );
}

const inputClass =
  "h-14 rounded-2xl border-royal-light/25 bg-background/60 pr-[4.25rem] pl-4 text-right text-base font-medium placeholder:font-normal placeholder:text-muted-foreground/80 focus-visible:border-royal-light focus-visible:ring-3 focus-visible:ring-royal-light/25 md:text-base short:h-12";

function IdLogin() {
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const navigate = useNavigate();

  const ready = userId.length >= MIN_ID_LENGTH && password.length >= MIN_PASSWORD_LENGTH;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready || connecting) return;
    setConnecting(true);
    setLoginError(null);
    try {
      const { data, error } = await supabase.functions.invoke("login-by-id", {
        body: { userId: userId.trim(), password },
      });
      if (error) throw error;
      if (!data?.session?.access_token || !data?.session?.refresh_token) {
        throw new Error(data?.error || "المعرّف أو كلمة المرور غير صحيحة.");
      }
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
      if (sessionError) throw sessionError;
      setPassword("");
      await navigate({ to: "/", replace: true });
    } catch (cause) {
      let message = "تعذر تسجيل الدخول الآن. حاول مرة أخرى.";
      const context = cause && typeof cause === "object" && "context" in cause
        ? (cause as { context?: unknown }).context
        : undefined;
      if (context instanceof Response) {
        try {
          const payload = await context.clone().json() as { error?: unknown; message?: unknown };
          const serverMessage = payload?.error ?? payload?.message;
          if (typeof serverMessage === "string" && serverMessage.trim()) message = serverMessage;
          else if (context.status === 400 || context.status === 401) message = "المعرّف أو كلمة المرور غير صحيحة.";
        } catch {
          if (context.status === 400 || context.status === 401) message = "المعرّف أو كلمة المرور غير صحيحة.";
        }
      } else if (cause instanceof Error && !cause.message.toLowerCase().includes("non-2xx")) {
        message = cause.message;
      }
      setLoginError(message);
      toast.error(message);
    } finally {
      setConnecting(false);
    }
  };

  return (
    <AuthShell>
      <header className="flex h-10 shrink-0 items-center short:h-8">
        <Button asChild variant="ghost" size="icon-lg" className="rounded-full">
          <Link to="/auth" aria-label="رجوع">
            <ChevronRight className="size-6" />
          </Link>
        </Button>
      </header>

      <div className="shrink-0 text-center">
        <BrandLogo className="animate-rise h-[min(20dvh,11rem)] short:h-[15dvh]" />
        <h1 className="mt-1 text-2xl font-extrabold short:text-xl">
          أهلاً بك في <BrandName className="text-3xl tracking-wide short:text-2xl" />
        </h1>
      </div>

      <div
        className="animate-rise bg-edge-flow shadow-panel mt-5 shrink-0 rounded-3xl p-px short:mt-2.5"
        style={{ animationDelay: "150ms" }}
      >
        <form
          onSubmit={onSubmit}
          noValidate
          className="rounded-[calc(var(--radius-3xl)-1px)] bg-card/95 p-5 backdrop-blur-xl short:p-3.5"
        >
          <div className="mb-4 text-center short:mb-2.5">
            <h2 className="text-lg leading-tight font-extrabold short:text-base">
              تسجيل الدخول بالمعرّف
            </h2>
            <p className="mt-1 text-xs text-muted-foreground short:hidden">
              ادخل المعرّف وكلمة المرور الخاصة بحسابك
            </p>
          </div>

          <div className="space-y-3 short:space-y-2.5">
            <Field id="user-id" label="المعرّف (ID)" icon="ID">
              <Input
                id="user-id"
                dir="ltr"
                inputMode="numeric"
                autoComplete="username"
                placeholder="أدخل المعرّف"
                value={userId}
                onChange={(e) => setUserId(e.target.value.replace(/\D/g, "").slice(0, 20))}
                className={`${inputClass} tracking-widest placeholder:tracking-normal`}
              />
            </Field>
            <Field
              id="password"
              label="كلمة المرور"
              icon={<LockKeyhole />}
              trailing={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full text-muted-foreground"
                  aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </Button>
              }
            >
              <Input
                id="password"
                dir="ltr"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                maxLength={72}
                placeholder="أدخل كلمة المرور"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pl-14`}
              />
            </Field>
          </div>

          {loginError ? <p role="alert" className="mt-3 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">{loginError}</p> : null}
          <Button
            type="submit"
            variant="royal"
            size="auth"
            className="mt-4 short:mt-3 short:h-12"
            disabled={!ready || connecting}
          >
            {ready && (
              <span
                aria-hidden="true"
                className="animate-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-linear-to-r from-transparent via-foreground/35 to-transparent"
              />
            )}
            {connecting ? "جارٍ التحقق من الحساب…" : "تسجيل الدخول"}
          </Button>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground short:hidden">
            <Info aria-hidden="true" className="size-3.5 text-royal-light" />
            المعرّف أرقام فقط، وكلمة المرور 6 أحرف على الأقل
          </p>
        </form>
      </div>

      <div className="mt-auto shrink-0 pt-3 short:pt-2">
        <TermsNote />
      </div>
    </AuthShell>
  );
}
