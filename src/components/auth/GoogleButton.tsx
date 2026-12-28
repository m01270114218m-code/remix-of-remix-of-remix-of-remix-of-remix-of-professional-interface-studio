import { useNavigate } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { GoogleLogo } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Design preview only: no real Google account is contacted. It shows the connecting state and
 * then opens the new-user screen, the path a first-time Google user takes.
 */
export function GoogleButton({ className }: { className?: string }) {
  const navigate = useNavigate();
  const [connecting, setConnecting] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onClick = () => {
    setConnecting(true);
    timer.current = window.setTimeout(() => {
      void navigate({ to: "/new-user" });
    }, 900);
  };

  return (
    <Button
      variant="google"
      size="auth"
      className={cn("gap-2.5 text-sm disabled:opacity-80 short:h-12", className)}
      disabled={connecting}
      onClick={onClick}
    >
      {connecting ? <LoaderCircle className="animate-spin" /> : <GoogleLogo />}
      {connecting ? "جارٍ الاتصال بحساب Google…" : "المتابعة باستخدام Google"}
    </Button>
  );
}
