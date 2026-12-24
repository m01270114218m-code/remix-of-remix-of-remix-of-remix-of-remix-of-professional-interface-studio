import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useGoBack } from "@/hooks/use-back";

const backClass = "grid size-9 place-items-center justify-self-start";

/** Top bar of a screen opened from «أنا»: back arrow, centred title, optional action. */
export function ScreenHeader({ title, action, back }: { title: string; action?: ReactNode; back?: "settings" | "store" | "wallet" | "profile-info" | "family" }) {
  const goBack = useGoBack();
  const icon = <ChevronRight className="size-7" strokeWidth={2.6} />;
  return (
    <header className="relative grid grid-cols-[1fr_auto_1fr] items-center px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
      {back === "settings" ? (
        <Link to="/settings" onClick={goBack} aria-label="رجوع" className={backClass}>
          {icon}
        </Link>
      ) : back === "store" ? (
        <Link to="/store" search={{}} onClick={goBack} aria-label="رجوع" className={backClass}>
          {icon}
        </Link>
      ) : back === "profile-info" ? (
        <Link to="/profile/info" onClick={goBack} aria-label="رجوع" className={backClass}>
          {icon}
        </Link>
      ) : back === "family" ? (
        <Link to="/family" search={{}} onClick={goBack} aria-label="رجوع" className={backClass}>
          {icon}
        </Link>
      ) : back === "wallet" ? (
        <Link to="/wallet" search={{}} onClick={goBack} aria-label="رجوع" className={backClass}>
          {icon}
        </Link>
      ) : (
        <Link to="/" search={{ tab: "me" }} onClick={goBack} aria-label="رجوع" className={backClass}>
          {icon}
        </Link>
      )}
      <h1 className="text-[17px] font-bold">{title}</h1>
      <span className="justify-self-end pe-1.5">{action}</span>
    </header>
  );
}
