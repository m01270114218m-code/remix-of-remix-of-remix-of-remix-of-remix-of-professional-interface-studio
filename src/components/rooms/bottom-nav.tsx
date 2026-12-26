import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";

import navBg from "@/assets/navbg.webp";
import navRoom from "@/assets/nav-room.webp";
import navEvent from "@/assets/nav-event.webp";
import navMsg from "@/assets/nav-msg.webp";
import navMe from "@/assets/nav-me.webp";

const navItems = [
  { label: "الغرفة", icon: navRoom },
  { label: "فعالية", icon: navEvent },
  { label: "رسالة", icon: navMsg },
  { label: "أنا", icon: navMe },
] as const;

export type NavLabel = "الغرفة" | "فعالية" | "رسالة" | "أنا";

const itemClass = "relative flex w-full flex-col items-center gap-1";

function NavItem({ label, active, children }: { label: string; active: boolean; children: ReactNode }) {
  const current = active ? ("page" as const) : undefined;
  if (label === "الغرفة")
    return (
      <Link to="/" search={{}} aria-current={current} className={itemClass}>
        {children}
      </Link>
    );
  if (label === "أنا")
    return (
      <Link to="/" search={{ tab: "me" }} aria-current={current} className={itemClass}>
        {children}
      </Link>
    );
  if (label === "فعالية")
    return (
      <Link to="/events" aria-current={current} className={itemClass}>
        {children}
      </Link>
    );
  return (
    <Link to="/messages" search={{}} aria-current={current} aria-label="الرسائل" className={itemClass}>
      {children}
    </Link>
  );
}

/** The app's main navigation, fixed to the bottom of the home screens. */
export function BottomNav({ active }: { active: NavLabel }) {
  const hideForMessages = useRouterState({
    select: (state) => {
      const pathname = state.location.pathname.replace(/\\/+$/, "") || "/";
      const matchedMessagesRoute = state.matches.some((match) =>
        String(match.routeId ?? "").replace(/\\/+$/, "").startsWith("/messages"),
      );
      return pathname === "/messages" || pathname.startsWith("/messages/") || matchedMessagesRoute;
    },
  });
  if (hideForMessages) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[480px]" aria-label="التنقل الرئيسي">
      <img
        src={navBg}
        alt=""
        className="absolute inset-0 size-full object-cover object-bottom"
        style={{ maskImage: "linear-gradient(to bottom, transparent 0, black 26%)" }}
      />
      <ul className="relative flex items-end justify-around px-1 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-6">
        {navItems.map((n) => {
          const on = n.label === active;
          return (
            <li key={n.label} className="min-w-0 flex-1">
              <NavItem label={n.label} active={on}>
                <span className="relative grid h-11 place-items-end">
                  <img src={n.icon} alt="" className={`w-auto object-contain drop-shadow transition-all ${on ? "h-11" : "h-8 opacity-90"}`} />
                </span>
                <span className={`whitespace-nowrap text-[11px] ${on ? "font-extrabold text-ink" : "text-ink-soft"}`}>{n.label}</span>
              </NavItem>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
