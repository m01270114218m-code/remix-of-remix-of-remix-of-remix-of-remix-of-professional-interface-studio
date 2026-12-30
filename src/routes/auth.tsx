import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Capacitor } from "@capacitor/core";
import { supabase } from "@/integrations/supabase/client";
import { NativeGoogleAuth } from "@/lib/native-google-auth";

const GOOGLE_WEB_CLIENT_ID = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID || "452109866920-fr8e0qg3vaf4sqc2n3p2atl3rm678vg0.apps.googleusercontent.com";

/**
 * The sign-in screen remains visually unchanged. Native Google authentication
 * is handled by Android Credential Manager; tokens never cross the frame boundary.
 */
const REFERENCE_ORIGIN = "https://google-id-sign-in.pages.dev";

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
  const navigate = useNavigate();

  useEffect(() => {
    let busy = false;
    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== REFERENCE_ORIGIN) return;
      if (event.source !== frameRef.current?.contentWindow) return;
      if (!event.data || typeof event.data !== "object") return;
      if (busy) {
        const responseType = event.data?.type === "ARAB_UNITY_ID_LOGIN"
          ? "ARAB_UNITY_ID_LOGIN_RESULT"
          : "ARAB_UNITY_AUTH_RESULT";
        (event.source as Window | null)?.postMessage(
          { type: responseType, success: false, message: "هناك طلب تسجيل دخول جارٍ بالفعل. انتظر لحظة ثم أعد المحاولة." },
          event.origin,
        );
        return;
      }

      if (event.data.type === "ARAB_UNITY_AUTH_REQUEST" && event.data.provider === "google") {
        busy = true;
        try {
          if (Capacitor.isNativePlatform()) {
            if (!GOOGLE_WEB_CLIENT_ID) throw new Error("إعداد Google Web Client ID غير مكتمل.");
            const nonceBytes = crypto.getRandomValues(new Uint8Array(32));
            const rawNonce = Array.from(nonceBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
            const credential = await NativeGoogleAuth.signIn({ serverClientId: GOOGLE_WEB_CLIENT_ID, nonce: rawNonce });
            if (!credential?.idToken) throw new Error("لم يتم استلام رمز Google.");
            const { error } = await supabase.auth.signInWithIdToken({
              provider: "google",
              token: credential.idToken,
              nonce: rawNonce,
            });
            if (error) throw error;
          } else {
            const { error } = await supabase.auth.signInWithOAuth({
              provider: "google",
              options: { redirectTo: window.location.origin, queryParams: { prompt: "select_account" } },
            });
            if (error) throw error;
            return;
          }

          (event.source as Window | null)?.postMessage(
            { type: "ARAB_UNITY_AUTH_RESULT", success: true },
            event.origin,
          );
          await navigate({ to: "/", replace: true });
        } catch (error) {
          console.error("[auth] Native Google sign-in failed", error);
          const nativeMessage = error instanceof Error ? error.message : String(error ?? "");
          // Credential Manager may be disabled by the user's Google sign-in prompt preference.
          // Fall back to the standard OAuth account picker without changing the APK.
          if (Capacitor.isNativePlatform() && /28439|User disabled the feature|sign-in prompt/i.test(nativeMessage)) {
            try {
              const { error: oauthError } = await supabase.auth.signInWithOAuth({
                provider: "google",
                options: { redirectTo: window.location.origin, queryParams: { prompt: "select_account" } },
              });
              if (oauthError) throw oauthError;
              return;
            } catch (fallbackError) {
              console.error("[auth] Google OAuth fallback failed", fallbackError);
              error = fallbackError;
            }
          }
          busy = false;
          const message = error instanceof Error ? error.message : "تعذر تسجيل الدخول باستخدام Google";
          (event.source as Window | null)?.postMessage(
            { type: "ARAB_UNITY_AUTH_RESULT", success: false, message },
            event.origin,
          );
          toast.error(message);
        }
        return;
      }

      if (event.data.type === "ARAB_UNITY_ID_LOGIN") {
        const userId = String(event.data.userId ?? "");
        const password = String(event.data.password ?? "");
        if (!/^\d{1,20}$/.test(userId) || password.length < 1 || password.length > 72) {
          (event.source as Window | null)?.postMessage(
            { type: "ARAB_UNITY_ID_LOGIN_RESULT", success: false, message: "أدخل المعرّف وكلمة المرور بشكل صحيح." },
            event.origin,
          );
          return;
        }

        busy = true;
        try {
          const { data, error } = await supabase.functions.invoke("login-by-id", {
            body: { userId, password },
          });
          if (error) throw error;
          if (!data?.session?.access_token || !data?.session?.refresh_token) {
            throw new Error(data?.error || "بيانات تسجيل الدخول غير صحيحة.");
          }
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
          });
          if (sessionError) throw sessionError;
          (event.source as Window | null)?.postMessage(
            { type: "ARAB_UNITY_ID_LOGIN_RESULT", success: true },
            event.origin,
          );
          await navigate({ to: "/", replace: true });
        } catch (error) {
          console.error("[auth] ID login failed", error);
          let message = "تعذر تسجيل الدخول الآن. حاول مرة أخرى.";
          const context = error && typeof error === "object" && "context" in error
            ? (error as { context?: unknown }).context
            : undefined;
          if (context instanceof Response) {
            try {
              const payload = await context.clone().json() as { error?: unknown; message?: unknown };
              const serverMessage = payload?.error ?? payload?.message;
              if (typeof serverMessage === "string" && serverMessage.trim()) message = serverMessage;
              else if (context.status === 401 || context.status === 400) message = "المعرّف أو كلمة المرور غير صحيحة.";
            } catch {
              if (context.status === 401 || context.status === 400) message = "المعرّف أو كلمة المرور غير صحيحة.";
            }
          } else if (error instanceof Error && !error.message.includes("non-2xx")) {
            message = error.message;
          }
          (event.source as Window | null)?.postMessage(
            { type: "ARAB_UNITY_ID_LOGIN_RESULT", success: false, message },
            event.origin,
          );
        } finally {
          busy = false;
        }
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate]);

  return (
    <iframe
      ref={frameRef}
      title="صفحة تسجيل الدخول"
      src={REFERENCE_ORIGIN + "/"}
      className="fixed inset-0 z-[10000] block h-[100dvh] w-screen border-0 bg-transparent"
      style={{ transform: "translateY(-4px)" }}
      allow="camera; microphone; clipboard-read; clipboard-write"
      allowFullScreen
      onLoad={() => {
        [0, 250, 900].forEach((delay) => {
          window.setTimeout(() => {
            frameRef.current?.contentWindow?.postMessage(
              { type: "ARAB_UNITY_INIT" },
              REFERENCE_ORIGIN,
            );
          }, delay);
        });
      }}
    />
  );
}
