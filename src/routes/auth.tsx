import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Gift, Globe2, Mic } from "lucide-react";

import { AuthShell, BrandLogo, BrandName, TermsNote, VoiceWave } from "@/components/auth/AuthShell";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { ReportButton } from "@/components/auth/ReportButton";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Yaman Live — تسجيل الدخول" },
      {
        name: "description",
        content:
          "سجّل دخولك إلى Yaman Live بحساب Google أو بالمعرّف، وانضم للغرف الصوتية المباشرة.",
      },
      { property: "og:title", content: "Yaman Live — تسجيل الدخول" },
      {
        property: "og:description",
        content:
          "سجّل دخولك إلى Yaman Live بحساب Google أو بالمعرّف، وانضم للغرف الصوتية المباشرة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Welcome,
});

const HIGHLIGHTS = [
  { icon: Mic, label: "غرف صوتية" },
  { icon: Gift, label: "هدايا فاخرة" },
  { icon: Globe2, label: "أصدقاء جدد" },
];

const TAGLINE = ["عالمك", "الصوتي", "المباشر..", "صوتك", "يوصل", "لكل", "مكان"];

function Welcome() {
  const [busy, setBusy] = useState(false);
  const signInWithGoogle = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth`, queryParams: { prompt: "select_account" } } });
      if (error) throw error;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذّر الاتصال بحساب Google.");
      setBusy(false);
    }
  };
  return (
    <AuthShell>
      <ReportButton className="absolute top-[max(1rem,env(safe-area-inset-top))] left-5 z-10 short:top-3 short:left-4" />
      <section className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
        <BrandLogo className="animate-rise h-[min(38dvh,20rem)]" />
        <h1 className="mt-1 text-5xl leading-tight tracking-wide short:text-4xl">
          <BrandName />
        </h1>
        <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-1.5 text-base text-muted-foreground short:text-sm">
          {TAGLINE.map((word, i) => (
            <span
              key={word}
              className="animate-rise inline-block"
              style={{ animationDelay: `${750 + i * 110}ms` }}
            >
              {word}
            </span>
          ))}
        </p>
        <VoiceWave className="mt-2 short:mt-1.5" />
        <ul
          className="animate-rise mt-5 flex flex-wrap justify-center gap-2 short:hidden"
          style={{ animationDelay: "1500ms" }}
        >
          {HIGHLIGHTS.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="flex items-center gap-1.5 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs font-medium text-foreground backdrop-blur-md"
            >
              <Icon aria-hidden="true" className="size-3.5 text-primary" />
              {label}
            </li>
          ))}
        </ul>
      </section>

      <section
        className="animate-rise mt-4 flex shrink-0 flex-col gap-3 short:gap-2.5"
        style={{ animationDelay: "500ms" }}
      >
        <Button asChild variant="royal" size="auth" className="short:h-12">
          <Link to="/id-login">
            <span
              aria-hidden="true"
              className="animate-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-linear-to-r from-transparent via-foreground/35 to-transparent"
            />
            تسجيل الدخول بالمعرّف
          </Link>
        </Button>
        <GoogleButton onClick={signInWithGoogle} loading={busy} />
        <div className="mt-2 short:mt-0.5">
          <TermsNote />
        </div>
      </section>
    </AuthShell>
  );
}
