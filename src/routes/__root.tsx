import { Toaster } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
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

  if (pathname === "/auth") {
    if (!loading && user) return <Navigate to="/" replace />;
    return <Outlet />;
  }
  if (loading) return <div className="min-h-dvh bg-stage" />;
  if (!user) return <Navigate to="/auth" replace />;
  return <RoomWarmupGate pathname={pathname}><Outlet /></RoomWarmupGate>;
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
        <PersistentRoomHost />
      </PersistentRoomProvider>
      <Toaster position="bottom-center" dir="rtl" visibleToasts={1} offset={120} mobileOffset={{ bottom: 120 }} duration={2500} />
    </QueryClientProvider>
  );
}
