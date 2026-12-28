import { useState } from "react";
import { Bug, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

function diagnosticText(error: unknown): string {
  let value = "";
  if (error instanceof Error) value = error.stack || `${error.name}: ${error.message}`;
  else if (typeof error === "string") value = error;
  else {
    try { value = JSON.stringify(error, null, 2) || String(error); }
    catch { value = String(error); }
  }
  return value
    .replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, "[مفتاح مخفي]")
    .replace(/(Bearer\s+)[A-Za-z0-9._~-]+/gi, "$1[بيانات مخفية]")
    .replace(/((?:password|token|secret|api[_-]?key)\s*[:=]\s*)[^\s,;]+/gi, "$1[بيانات مخفية]")
    .slice(0, 6000);
}

export function ErrorReportButton({
  error,
  source,
  roomId,
  className = "",
}: {
  error: unknown;
  source: string;
  roomId?: string;
  className?: string;
}) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (sending || sent) return;
    setSending(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("سجّل الدخول أولاً حتى نرسل البلاغ للإدارة.");

      const { data: profile } = await (supabase as any).from("profiles")
        .select("display_name,uid,public_id")
        .eq("id", auth.user.id)
        .maybeSingle();

      const { error: insertError } = await (supabase as any).from("app_error_reports").insert({
        reporter_id: auth.user.id,
        reporter_name: String(profile?.display_name ?? "").slice(0, 100),
        reporter_uid: profile?.uid != null ? String(profile.uid) : profile?.public_id != null ? String(profile.public_id) : null,
        source: String(source || "app").slice(0, 80),
        page_path: typeof window !== "undefined" ? window.location.pathname.slice(0, 500) : "",
        room_id: roomId ? String(roomId).slice(0, 120) : null,
        error_message: diagnosticText(error),
        user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 500) : null,
      });
      if (insertError) throw insertError;
      setSent(true);
      toast.success("تم إرسال البلاغ إلى الإدارة");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "تعذر إرسال البلاغ");
    } finally {
      setSending(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void submit()}
      disabled={sending || sent}
      className={className || "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-amber-500/50 bg-amber-500/10 px-5 text-sm font-bold text-amber-700 disabled:opacity-70"}
    >
      {sending ? <Loader2 className="size-4 animate-spin" /> : sent ? <CheckCircle2 className="size-4" /> : <Bug className="size-4" />}
      {sending ? "جارٍ إرسال البلاغ…" : sent ? "تم إرسال البلاغ" : "إبلاغ الإدارة"}
    </button>
  );
}
