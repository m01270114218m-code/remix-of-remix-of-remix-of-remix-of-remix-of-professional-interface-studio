import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { useAuthUser } from "@/hooks/use-auth";
import { ScreenHeader } from "./screen-header";

/** Shell shared by every page opened from the settings list. */
export function SettingsScreen({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-stage">
      <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-page pb-10 font-sans text-ink">
        <ScreenHeader title={title} back="settings" action={action} />
        <div className="mt-5">{children}</div>
      </main>
    </div>
  );
}

/** Renders its content for the signed-in account, or a sign-in prompt. */
export function SignInGate({ children }: { children: (userId: string) => ReactNode }) {
  const { user, loading } = useAuthUser();
  if (loading) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (!user)
    return (
      <div className="bg-surface px-4 py-8 text-center">
        <p className="text-[15px] text-ink-soft">سجّل الدخول لاستخدام هذه الصفحة</p>
        <Link to="/auth" className="btn-gold mx-auto mt-4 grid h-11 w-48 place-items-center rounded-full text-base">
          تسجيل الدخول
        </Link>
      </div>
    );
  return <>{children(user.id)}</>;
}
