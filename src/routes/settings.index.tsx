import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";

import { ScreenHeader } from "@/components/rooms/screen-header";
import { ConfirmCard } from "@/components/rooms/confirm-card";
import { AUTH_KEY, useAuthUser, useSignOut } from "@/hooks/use-auth";
import { screenHead } from "@/lib/head";

export const Route = createFileRoute("/settings/")({
  head: () => screenHead("الإعدادات", "إعدادات الحساب، الإشعارات، اللغة والخصوصية."),
  component: Settings,
});

const CACHE = "مسح ذاكرة التخزين المؤقت";

const groups = [
  [{ label: "اشعار الرسالة", to: "/settings/notifications" }],
  [
    { label: "تعيين كلمة مرور ID وربط الحساب", to: "/settings/account" },
    { label: "اعداد اللغة", to: "/settings/language" },
  ],
  [
    { label: "حول غرف الصوت", to: "/settings/about" },
    { label: "الاقتراحات", to: "/settings/feedback" },
  ],
  [{ label: "القائمة السوداء", to: "/settings/blocked" }],
  [{ label: CACHE, to: null }],
  [{ label: "بيان الخصوصية", to: "/settings/privacy" }],
] as const;

const rowClass = "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-start text-[15px]";

function Settings() {
  const { user, loading } = useAuthUser();
  const signOut = useSignOut();
  const queryClient = useQueryClient();
  const [confirmCache, setConfirmCache] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const clearCache = async () => {
    // Keep the session; drop everything the app has cached about rooms, moments and profiles.
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== AUTH_KEY[0] });
    if ("caches" in window) {
      const names = await caches.keys();
      await Promise.all(names.map((name) => caches.delete(name)));
    }
    toast("تم مسح ذاكرة التخزين المؤقت");
  };

  const chevron = <ChevronLeft className="size-5 text-ink-soft/50" />;

  return (
    <div className="min-h-dvh bg-stage">
      <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-page pb-10 font-sans text-ink">
        <ScreenHeader title="اعدادات" />
        <div className="mt-5 space-y-1.5">
          {groups.map((rows) => (
            <ul key={rows[0].label} className="divide-y divide-page bg-surface">
              {rows.map((row) => (
                <li key={row.label}>
                  {row.to === null ? (
                    <button type="button" onClick={() => setConfirmCache(true)} className={rowClass}>
                      <span className="truncate">{row.label}</span>
                      {chevron}
                    </button>
                  ) : (
                    <Link to={row.to} className={rowClass}>
                      <span className="truncate">{row.label}</span>
                      {chevron}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ))}
          {loading ? null : user ? (
            <button type="button" onClick={() => setConfirmSignOut(true)} className="w-full bg-surface py-3.5 text-center text-[15px] text-destructive">
              تسجيل الخروج
            </button>
          ) : (
            <Link to="/auth" className="block w-full bg-surface py-3.5 text-center text-[15px] font-bold text-teal">
              تسجيل الدخول
            </Link>
          )}
        </div>

        <ConfirmCard
          open={confirmCache}
          onOpenChange={setConfirmCache}
          message={<>هل تؤكد {CACHE}؟</>}
          note="سيُعاد تحميل الغرف واللحظات من جديد. لن تُحذف بياناتك ولن يُسجَّل خروجك."
          confirmLabel="تاكيد المسح"
          onConfirm={() => void clearCache()}
        />

        <ConfirmCard
          open={confirmSignOut}
          onOpenChange={setConfirmSignOut}
          message="هل تؤكد تسجيل الخروج من حسابك؟"
          confirmLabel="تسجيل الخروج"
          onConfirm={() => void signOut()}
        />
      </main>
    </div>
  );
}
