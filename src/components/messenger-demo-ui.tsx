import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Mars, Venus } from "lucide-react";
import type { ReactNode } from "react";

import type { Person } from "@/lib/messenger-demo-store";
import { BottomNav } from "@/components/rooms/bottom-nav";
import { AvatarFrame } from "@/components/rooms/bits";
import { fetchFrame } from "@/lib/rooms-data";
import { cn } from "@/lib/utils";

export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="min-h-dvh bg-surface">
      <div
        className={cn(
          "relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background pb-[calc(env(safe-area-inset-bottom)+6.5rem)] shadow-soft",
          className,
        )}
      >
        {children}
      </div>
      <BottomNav active="رسالة" />
    </div>
  );
}

export function TopBar({
  title,
  subtitle,
  end,
  back,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  end?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 grid h-14 grid-cols-[4.75rem_minmax(0,1fr)_4.75rem] items-center bg-inherit px-2">
      {back ?? (
        <Link to="/" aria-label="رجوع" className={backButtonClass}>
          <ChevronRight className="size-7" strokeWidth={2.4} />
        </Link>
      )}
      <div className="min-w-0 text-center">
        <h1 className="truncate text-[18px] font-medium leading-snug text-foreground">{title}</h1>
        {subtitle && <div className="flex justify-center">{subtitle}</div>}
      </div>
      <div className="flex items-center justify-end">{end}</div>
    </header>
  );
}

const bars = [
  { delay: "-0.2s", duration: "0.9s" },
  { delay: "-0.6s", duration: "0.7s" },
  { delay: "0s", duration: "1.1s" },
  { delay: "-0.4s", duration: "0.8s" },
  { delay: "-0.75s", duration: "1s" },
] as const;

/** Animated sound wave: bars that rise and fall from their centre. */
export function RoomIndicator({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("flex h-[18px] items-center gap-[2.5px]", className)}>
      {bars.map((bar, i) => (
        <span
          key={i}
          className="animate-sound-bar h-full w-[2.5px] rounded-full bg-current"
          style={{ animationDelay: bar.delay, animationDuration: bar.duration }}
        />
      ))}
    </span>
  );
}

/** Live badge shown while the person is inside a voice room: glowing disc, pulsing halo, sound wave. */
export function RoomBadge({ room, className }: { room: string; className?: string }) {
  const label = `موجود الآن في غرفة ${room}`;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn("relative flex size-9 shrink-0 items-center justify-center", className)}
    >
      <span className="animate-room-pulse absolute inset-0 rounded-full bg-primary" />
      <span className="animate-room-pulse absolute inset-0 rounded-full bg-primary [animation-delay:-0.9s]" />
      <span className="relative flex size-full items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-[0_4px_14px_-4px_var(--primary)] ring-2 ring-card">
        <RoomIndicator />
      </span>
    </span>
  );
}

export const backButtonClass =
  "flex size-10 items-center justify-center rounded-full text-foreground transition-colors active:bg-muted";

/** Online: green dot + "نشط الآن". Offline: grey dot + last seen time. */
export function Presence({ person, className }: { person: Person; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[12.5px] leading-none text-muted-foreground",
        className,
      )}
    >
      <span
        className={cn(
          "size-2 shrink-0 rounded-full",
          person.online ? "bg-online" : "bg-muted-foreground/50",
        )}
      />
      {person.online ? "نشط الآن" : `آخر ظهور ${person.lastSeen ?? "غير معروف"}`}
    </span>
  );
}

export function Avatar({
  person,
  className,
  showOnline,
}: {
  person: Person;
  className?: string;
  showOnline?: boolean;
}) {
  const frame = useQuery({ queryKey: ["chat-avatar-frame", person.id], queryFn: () => fetchFrame(person.id), staleTime: 30 * 60_000, refetchInterval: 45 * 60_000 });
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex size-12 shrink-0 items-center justify-center rounded-full text-2xl shadow-soft ring-2 ring-card",
        className,
      )}
      style={{
        background: `linear-gradient(140deg, oklch(0.84 0.1 ${person.hue}), oklch(0.56 0.15 ${person.hue + 40}))`,
      }}
    >
      {person.avatarUrl ? (
        <img
          src={person.avatarUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
          className="absolute inset-0 size-full rounded-full object-cover"
        />
      ) : (
        person.emoji
      )}
      <AvatarFrame asset={frame.data ?? null} />
      {showOnline && person.online && (
        <span className="absolute bottom-0 end-0 z-20 size-3.5 rounded-full bg-online ring-2 ring-card" />
      )}
    </span>
  );
}

export function GenderBadge({ person }: { person: Person }) {
  const Icon = person.gender === "male" ? Mars : Venus;
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-0.5 rounded-full px-2 text-[12px] font-bold leading-none tabular-nums text-primary-foreground",
        person.gender === "male" ? "bg-sky" : "bg-pink",
      )}
    >
      <span>{person.age}</span>
      <Icon className="size-3" strokeWidth={3} />
    </span>
  );
}
