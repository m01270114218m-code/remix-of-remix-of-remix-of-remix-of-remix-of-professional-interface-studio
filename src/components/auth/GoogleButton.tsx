import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GoogleLogo } from "@/components/auth/AuthShell";
import { cn } from "@/lib/utils";

export function GoogleButton({ onClick, loading = false, className }: { onClick: () => void; loading?: boolean; className?: string }) {
  return (
    <Button variant="google" size="auth" className={cn("gap-2.5 text-sm disabled:opacity-80 short:h-12", className)} disabled={loading} onClick={onClick}>
      {loading ? <LoaderCircle className="animate-spin" /> : <GoogleLogo />}
      {loading ? "جارٍ الاتصال بحساب Google…" : "المتابعة باستخدام Google"}
    </Button>
  );
}
