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
import { useEffect, useRef, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { AUTH_KEY, useAuthUser } from "@/hooks/use-auth";
import { RoomWarmupGate } from "@/components/room/room-warmup";
import { PersistentRoomHost, PersistentRoomProvider } from "@/components/room/persistent-room";
import { ErrorReportButton } from "@/components/app/ErrorReportButton";
import logo from "@/assets/yaman-live-logo.png";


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

function ConnectivitySplash() {
  return (
    <div role="status" aria-live="polite" aria-label="جارٍ التحقق من الاتصال" className="fixed inset-0 z-[20001] flex min-h-dvh items-center justify-center overflow-hidden bg-black">
      <div className="flex flex-col items-center">
        <img src={logo} alt="Yaman Live" className="h-[172px] w-[172px] animate-[yaman-root-logo-pulse_1640ms_ease-in-out_infinite] object-contain" />
        <div className="mt-4 flex items-center gap-2" aria-hidden="true">
          {[0, 1, 2].map((dot) => <span key={dot} className="size-1.5 rounded-full bg-[#ffc72c] animate-pulse" style={{ animationDelay: dot * 170 + "ms" }} />)}
        </div>
      </div>
      <style>{`@keyframes yaman-root-logo-pulse { 0%,100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-2px) scale(1.035); } }`}</style>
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
    <div className="flex min-h-dvh items-center justify-center bg-background px-5" dir="rtl">
      <section role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-[26px] bg-card px-6 py-7 text-center shadow-2xl ring-1 ring-border">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-destructive/10 text-2xl text-destructive" aria-hidden="true">!</div>
        <h1 className="mt-4 text-lg font-bold text-foreground">حصل خطأ</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">تعذر تحميل الصفحة. حاول مرة أخرى.</p>
        <button
          type="button"
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="mt-5 min-h-11 w-full rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground active:scale-[0.98]"
        >
          إعادة المحاولة
        </button>
        <ErrorReportButton
          error={error}
          source="root_page_error"
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-amber-500/50 bg-amber-500/10 px-5 text-sm font-bold text-amber-700 disabled:opacity-70"
        />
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
      <body style={{ backgroundColor: "#000", margin: 0 }}>
        {children}
        <Scripts />
      </body>
    </html>
  );
}


function DevelopmentNotice() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  return (
    <div
      dir="rtl"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+10px)] z-[20002] flex justify-center px-3"
    >
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex max-w-[min(94vw,390px)] items-center gap-2.5 rounded-full border border-red-200/50 bg-gradient-to-l from-red-700 via-red-600 to-rose-700 px-3 py-2.5 text-white shadow-[0_8px_28px_rgba(127,29,29,0.38)] ring-1 ring-white/15"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12 7.5v5.2m0 3.6h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </span>
        <span className="min-w-0 flex-1 text-center leading-tight">
          <span className="block text-sm font-extrabold tracking-wide">التطبيق قيد التطوير</span>
          <span className="mt-0.5 block text-[10px] font-medium text-red-50/90">نعمل على تحسين تجربتكم — شكراً لانتظاركم</span>
        </span>
        <span className="mr-0.5 h-2 w-2 shrink-0 animate-pulse rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]" />
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="إغلاق تنبيه التطبيق قيد التطوير"
          title="إغلاق التنبيه"
          className="mr-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-white/15 text-xl font-bold leading-none text-white ring-1 ring-white/25 transition hover:bg-white/25 active:scale-95"
        >
          ×
        </button>
      </div>
    </div>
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

function PullToRefresh({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const router = useRouter();
  const queryClient = useQueryClient();
  const enabled = pathname === "/" || pathname === "/events" || pathname.startsWith("/messages") || pathname.startsWith("/profile");
  const startY = useRef<number | null>(null);
  const [distance, setDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [armed, setArmed] = useState(false);

  const onTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!enabled || refreshing || window.scrollY > 2 || event.touches.length !== 1) return;
    startY.current = event.touches[0].clientY;
  };
  const onTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    if (startY.current === null || refreshing) return;
    const delta = Math.max(0, event.touches[0].clientY - startY.current);
    const next = Math.min(96, delta * 0.48);
    setDistance(next);
    setArmed(next >= 58);
  };
  const onTouchEnd = () => {
    if (startY.current === null) return;
    startY.current = null;
    if (armed && !refreshing) {
      setRefreshing(true);
      setDistance(68);
      void Promise.all([
        queryClient.invalidateQueries(),
        router.invalidate(),
      ]).finally(() => {
        setRefreshing(false);
        setDistance(0);
        setArmed(false);
      });
    } else {
      setDistance(0);
      setArmed(false);
    }
  };

  return (
    <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd} className="min-h-dvh">
      {enabled && distance > 0 ? (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-[19000] flex justify-center" style={{ paddingTop: "calc(env(safe-area-inset-top) + 8px)", opacity: Math.min(1, distance / 48) }} aria-live="polite" role="status">
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-black/65 px-4 py-2 text-white shadow-[0_8px_28px_rgba(0,0,0,.28)] backdrop-blur-xl">
            <span className={`size-4 rounded-full border-2 border-white/30 border-t-white ${refreshing ? "animate-spin" : armed ? "rotate-180" : ""}`} />
            <span className="text-xs font-semibold">{refreshing ? "جاري التحميل…" : armed ? "اترك للتحديث" : "اسحب للتحديث"}</span>
          </div>
        </div>
      ) : null}
      {children}
    </div>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  const router = useRouter();
  const [isOnline, setIsOnline] = useState<boolean | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
      console.warn("Yaman Live offline shell registration failed:", error);
    });
  }, []);

  useEffect(() => {
    let disposed = false;
    let checking = false;

    const checkInternet = async () => {
      if (checking || disposed) return;
      checking = true;
      if (!navigator.onLine) {
        if (!disposed) setIsOnline(false);
        checking = false;
        return;
      }

      const controller = new AbortController();
      // Probe the live Supabase backend, not the local Capacitor file origin.
      // A locally packaged WebView can load its own files while the device is offline.
      const timeout = window.setTimeout(() => controller.abort(), 5000);
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        if (!supabaseUrl) throw new Error("Connectivity endpoint unavailable");
        await fetch(supabaseUrl.replace(/\/+$/, "") + "/auth/v1/health", {
          method: "GET",
          mode: "no-cors",
          cache: "no-store",
          signal: controller.signal,
        });
        // A resolved opaque response proves DNS/TLS/network reachability.
        // Do not require HTTP 2xx: gateways may answer 401/404 to health probes.
        if (!disposed) setIsOnline(true);
      } catch {
        if (!disposed) setIsOnline(false);
      } finally {
        window.clearTimeout(timeout);
        checking = false;
      }
    };

    const handleOnline = () => { void checkInternet(); };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    void checkInternet();

    // Re-check frequently so a slow or lost connection hides every app route.
    const interval = window.setInterval(() => { void checkInternet(); }, 8000);
    return () => {
      disposed = true;
      window.clearInterval(interval);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    // Remove every unapproved external URL from rendered app text and links.
    // Only event and banner destinations are exempt.
    const approvedSelector = '[data-app-external-destination="event"], [data-app-external-destination="banner"]';
    const isApproved = (node: Node) => {
      const element = node.nodeType === Node.ELEMENT_NODE ? node as Element : node.parentElement;
      return !!element?.closest(approvedSelector);
    };
    const urlText = /(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"']+|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"']*)?/gi;
    const scrub = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) {
        if (!isApproved(root)) {
          const value = root.nodeValue || "";
          const cleaned = value.replace(urlText, "");
          if (cleaned !== value) root.nodeValue = cleaned;
        }
        return;
      }
      if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
      const element = root.nodeType === Node.ELEMENT_NODE ? root as Element : null;
      if (element?.tagName === "A" && !isApproved(element)) {
        const anchor = element as HTMLAnchorElement;
        let external = false;
        try { external = new URL(anchor.href, window.location.href).origin !== window.location.origin; } catch { /* ignore malformed href */ }
        if (external) {
          anchor.removeAttribute("href");
          anchor.removeAttribute("target");
          anchor.removeAttribute("rel");
          anchor.textContent = "";
        }
      }
      for (const child of Array.from(root.childNodes)) scrub(child);
    };
    scrub(document.body);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of Array.from(record.addedNodes)) scrub(node);
        if (record.type === "characterData") scrub(record.target);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["href"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    // External destinations are disabled throughout the app except for the
    // explicitly approved event and home-banner links.
    const blockUnapprovedExternalLinks = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.dataset.appExternalDestination === "event" || anchor.dataset.appExternalDestination === "banner") return;
      let destination: URL;
      try { destination = new URL(anchor.href, window.location.href); } catch { return; }
      if (destination.origin === window.location.origin) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    };
    document.addEventListener("click", blockUnapprovedExternalLinks, true);
    return () => document.removeEventListener("click", blockUnapprovedExternalLinks, true);
  }, []);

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
    <>
      <DevelopmentNotice />
      {isOnline === null ? <ConnectivitySplash /> : null}
      {isOnline === false ? <ConnectivitySplash /> : null}
      {isOnline === true ? (
        <QueryClientProvider client={queryClient}>
          <PersistentRoomProvider>
            <PullToRefresh><AuthenticatedRoutes /></PullToRefresh>
            <BanNotice />
            <PersistentRoomHost />
          </PersistentRoomProvider>
          <Toaster position="bottom-center" dir="rtl" visibleToasts={1} offset={120} mobileOffset={{ bottom: 120 }} duration={2500} />
        </QueryClientProvider>
      ) : null}
    </>
  );
}
