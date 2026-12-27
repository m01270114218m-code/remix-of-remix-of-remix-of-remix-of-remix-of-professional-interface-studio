import { Toaster } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Link,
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
import { RoomWarmupGate } from "@/components/room/room-warmup";
import { PersistentRoomHost, PersistentRoomProvider } from "@/components/room/persistent-room";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <details className="mx-auto mt-4 max-w-full rounded-lg border border-border bg-muted/40 p-3 text-start">
          <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">تفاصيل الخطأ للتشخيص</summary>
          <pre dir="ltr" className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words text-left text-xs text-destructive">
            {error instanceof Error ? `${error.name}: ${error.message}` : String(error)}
          </pre>
          <p className="mt-2 text-[11px] text-muted-foreground">أرسل نص هذا التفصيل لتحديد سبب العطل بدقة.</p>
        </details>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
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
