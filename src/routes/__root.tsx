import { Toaster } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Navigate,
  useRouterState,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { AUTH_KEY, useAuthUser } from "@/hooks/use-auth";
import { useIsAdmin } from "@/hooks/use-admin";
import { RoomWarmupGate } from "@/components/room/room-warmup";
import { PersistentRoomHost, PersistentRoomProvider } from "@/components/room/persistent-room";

function NotFoundComponent() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-5" dir="rtl">
      <section role="alert" className="w-full max-w-sm rounded-[26px] bg-card px-6 py-7 text-center shadow-2xl ring-1 ring-border">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-muted text-2xl" aria-hidden="true">ⓘ</div>
        <h1 className="mt-4 text-lg font-bold text-foreground">الصفحة غير موجودة</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">تعذر العثور على الصفحة المطلوبة.</p>
        <button type="button" onClick={() => { window.location.href = "/"; }} className="mt-5 min-h-11 w-full rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground active:scale-[0.98]">العودة للتطبيق</button>
      </section>
    </div>
  );
}

function getVisibleErrorDetails(error: unknown): string {
  if (error instanceof Error) {
    const cause = error.cause instanceof Error ? `\\n\\nالسبب الأصلي: ${error.cause.message}` : "";
    const stack = error.stack ? `\\n\\nالتفاصيل التقنية:\\n${error.stack.split("\\n").slice(0, 8).join("\\n")}` : "";
    return `${error.name}: ${error.message || "خطأ غير معروف"}${cause}${stack}`
      .replace(/(sb_(?:secret|publishable)_[A-Za-z0-9_-]+)/g, "[مفتاح محجوب]")
      .replace(/(Bearer\\s+)[A-Za-z0-9._~-]+/gi, "$1[محجوب]")
      .slice(0, 3500);
  }
  try {
    return JSON.stringify(error, null, 2).slice(0, 3500) || "لم تصل تفاصيل إضافية من النظام.";
  } catch {
    return String(error).slice(0, 3500);
  }
}

function getVisibleErrorDetails(error: unknown): string {
  if (error instanceof Error) {
    const cause = error.cause instanceof Error ? `\\n\\nالسبب الأصلي: ${error.cause.message}` : "";
    const stack = error.stack ? `\\n\\nالتفاصيل التقنية:\\n${error.stack.split("\\n").slice(0, 8).join("\\n")}` : "";
    return `${error.name}: ${error.message || "خطأ غير معروف"}${cause}${stack}`
      .replace(/(sb_(?:secret|publishable)_[A-Za-z0-9_-]+)/g, "[مفتاح محجوب]")
      .replace(/(Bearer\\s+)[A-Za-z0-9._~-]+/gi, "$1[محجوب]")
      .slice(0, 3500);
  }
  try { return JSON.stringify(error, null, 2).slice(0, 3500) || "لم تصل تفاصيل إضافية من النظام."; }
  catch { return String(error).slice(0, 3500); }
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error("[Yaman Live page error]", error);
  const router = useRouter();
  const { isAdmin, loading: adminLoading } = useIsAdmin();
  const details = getVisibleErrorDetails(error);
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  // Fail closed: diagnostics stay hidden until the admin role is confirmed.
  const showDiagnostics = isAdmin && !adminLoading;

  return (
    <div className="flex min-h-dvh items-center justify-center bg-white px-5 py-6" dir="rtl">
      <section role="alertdialog" aria-modal="true" className="w-full max-w-[620px] rounded-[32px] border border-slate-200 bg-white px-6 py-8 text-center shadow-[0_24px_60px_rgba(15,23,42,0.12)] sm:px-10">
        <div className="mx-auto grid size-20 place-items-center rounded-full bg-rose-100 text-4xl font-bold text-rose-600" aria-hidden="true">!</div>
        <h1 className="mt-6 text-2xl font-bold text-slate-950">حصل خطأ</h1>
        <p className="mt-4 text-base leading-7 text-slate-500">
          {showDiagnostics
            ? "تعذر تحميل الصفحة. تفاصيل الخطأ التشخيصية متاحة لحساب المدير فقط."
            : "تعذر تحميل الصفحة. حاول مرة أخرى."}
        </p>
        {showDiagnostics ? (
          <details open className="mt-5 rounded-xl border border-rose-200 bg-slate-50 p-3 text-start">
            <summary className="cursor-pointer text-sm font-bold text-slate-900">تفاصيل سبب الخطأ (للمدير فقط)</summary>
            <pre dir="ltr" className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap break-words text-left text-xs leading-5 text-rose-700">{details}</pre>
          </details>
        ) : null}
        <button
          type="button"
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="mt-7 min-h-[58px] w-full rounded-full bg-slate-900 px-5 text-base font-bold text-white active:scale-[0.98]"
        >
          إعادة المحاولة
        </button>
        <button type="button" onClick={() => { window.location.href = "/"; }} className="mt-3 min-h-11 w-full rounded-full border border-slate-200 px-5 text-sm font-semibold text-slate-700">
          العودة للرئيسية
        </button>
      </section>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "الوحدة العربية" },
      { name: "description", content: "تطبيق الوحدة العربية للغرف الصوتية والتواصل." },
      { name: "theme-color", content: "#ffffff" },
      { name: "msapplication-navbutton-color", content: "#ffffff" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { property: "og:title", content: "الوحدة العربية" },
      { property: "og:description", content: "تطبيق الوحدة العربية للغرف الصوتية والتواصل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://google-id-sign-in.pages.dev" },
      { rel: "dns-prefetch", href: "https://pkqcxcfuelubonlkjgoq.supabase.co" },
      { rel: "preconnect", href: "https://pkqcxcfuelubonlkjgoq.supabase.co", crossOrigin: "anonymous" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Noto+Naskh+Arabic:wght@400;500;600;700&family=Lalezar&family=Tajawal:wght@400;500;700;900&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function BanNotice() {
  const { user } = useAuthUser();
  const ban = useQuery({
    queryKey: ["active-account-ban", user?.id],
    enabled: !!user?.id,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("user_bans").select("reason,message,duration_minutes,created_at,expires_at").eq("user_id", user!.id).eq("active", true).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  if (!ban.data) return null;
  const duration = ban.data.duration_minutes == null ? "حظر دائم" : ban.data.duration_minutes % 1440 === 0 ? (ban.data.duration_minutes / 1440) + " يوم" : ban.data.duration_minutes % 60 === 0 ? (ban.data.duration_minutes / 60) + " ساعة" : ban.data.duration_minutes + " دقيقة";
  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" dir="rtl">
      <section role="alertdialog" aria-modal="true" className="w-full max-w-[420px] overflow-hidden rounded-3xl border border-rose-200/70 bg-white shadow-2xl">
        <div className="bg-gradient-to-l from-rose-800 to-red-600 px-5 py-5 text-center text-white">
          <div className="mx-auto grid size-14 place-items-center rounded-full border border-white/40 bg-white/15 text-3xl">⛔</div>
          <h2 className="mt-3 text-xl font-black">تم إيقاف حسابك من التطبيق</h2>
          <p className="mt-1 text-sm text-white/85">يرجى مراجعة تفاصيل القرار أدناه</p>
        </div>
        <div className="space-y-3 p-5 text-slate-800">
          <div className="rounded-2xl bg-rose-50 p-3"><p className="text-xs font-bold text-rose-700">سبب الحظر</p><p className="mt-1 whitespace-pre-wrap break-words text-sm font-semibold">{ban.data.reason}</p></div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-slate-100 p-3"><p className="text-xs text-slate-500">المدة</p><p className="mt-1 text-sm font-black">{duration}</p></div>
            <div className="rounded-xl bg-slate-100 p-3"><p className="text-xs text-slate-500">ينتهي الحظر</p><p className="mt-1 text-sm font-black">{ban.data.expires_at ? new Date(ban.data.expires_at).toLocaleString("ar-EG") : "غير محدد"}</p></div>
          </div>
          {ban.data.message ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3"><p className="text-xs font-bold text-amber-800">رسالة الإدارة</p><p className="mt-1 whitespace-pre-wrap break-words text-sm">{ban.data.message}</p></div> : null}
          <p className="text-center text-xs leading-6 text-slate-500">لن تتمكن من استخدام خدمات التطبيق حتى انتهاء الحظر أو رفعه من الإدارة.</p>
        </div>
      </section>
    </div>
  );
}
function AuthenticatedRoutes() {
  const { user, loading } = useAuthUser();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!user) return;
    const channel = supabase.channel(`account-live:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: `id=eq.${user.id}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
        void queryClient.invalidateQueries({ queryKey: ["profile-stats", user.id] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "wallets", filter: `user_id=eq.${user.id}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ["wallet", user.id] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user?.id, queryClient]);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const accountSetup = useQuery({
    queryKey: ["account-setup", user?.id],
    enabled: !!user,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("profiles")
        .select("country,setup_complete,created_at")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data as { country: string | null; setup_complete: boolean; created_at: string } | null;
    },
  });

  const authEntry = pathname === "/auth" || pathname === "/id-login" || pathname === "/new-user";
  if (loading) return <div className="min-h-dvh bg-stage" />;
  if (!user) return authEntry ? <Outlet /> : <Navigate to="/auth" replace />;
  if (accountSetup.isPending) return <div className="min-h-dvh bg-stage" />;
  // Existing accounts predate the new onboarding gate. Preserve their access and all saved data;
  // only accounts created after this rollout must complete the new profile setup.
  const legacyAccount = !!accountSetup.data?.created_at && Date.parse(accountSetup.data.created_at) < Date.parse("2026-12-27T00:00:00Z");
  const setupComplete = legacyAccount || (!!accountSetup.data?.setup_complete && !!accountSetup.data.country);
  if (setupComplete) return authEntry ? <Navigate to="/" replace /> : <RoomWarmupGate pathname={pathname}><Outlet /></RoomWarmupGate>;
  if (pathname === "/new-user") return <Outlet />;
  return <Navigate to="/new-user" replace />;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      queryClient.setQueryData(AUTH_KEY, session?.user ?? null);
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient, router]);

  return (
    <QueryClientProvider client={queryClient}>
      <PersistentRoomProvider>
        <AuthenticatedRoutes />
        <BanNotice />
        <PersistentRoomHost />
      </PersistentRoomProvider>
      <Toaster position="bottom-center" dir="rtl" visibleToasts={1} offset={120} mobileOffset={{ bottom: 120 }} duration={2500} />
    </QueryClientProvider>
  );
}
