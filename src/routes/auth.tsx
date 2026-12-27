import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/**
 * Reference UI runs in a cross-origin iframe. It may request an auth action,
 * but the app validates the exact frame origin/source and owns the Supabase
 * OAuth flow. No access token is posted across the frame boundary.
 */
const REFERENCE_ORIGIN = "https://4134294e.google-id-sign-in.pages.dev";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
    ],
  }),
  component: ReferenceSignIn,
});

function ReferenceSignIn() {
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let busy = false;
    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== REFERENCE_ORIGIN) return;
      if (event.source !== frameRef.current?.contentWindow) return;
      if (!event.data || event.data.type !== "ARAB_UNITY_AUTH_REQUEST") return;
      if (event.data.provider !== "google" || busy) return;

      busy = true;
      try {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: window.location.origin,
            queryParams: { prompt: "select_account" },
          },
        });
        if (error) throw error;
      } catch (error) {
        busy = false;
        console.error("[auth] Google OAuth could not start", error);
        toast.error(error instanceof Error ? error.message : "تعذر بدء تسجيل الدخول باستخدام Google");
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <iframe
      ref={frameRef}
      title="صفحة تسجيل الدخول"
      src={REFERENCE_ORIGIN + "/"}
      className="fixed inset-0 z-[10000] block h-[100dvh] w-screen border-0 bg-transparent"
      allow="camera; microphone; clipboard-read; clipboard-write"
      allowFullScreen
    />
  );
}
