import type { ReactNode } from "react";
import { useEffect } from "react";

import emptyArt from "@/assets/empty.webp";
import { WealthEmblem } from "./wealth-emblem";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { fetchFrame, fetchUserBadges, type ProfileCatalogAsset } from "@/lib/rooms-data";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Country = "eg" | "dz" | "ae" | "jo";

const flagBg: Record<Country, string> = {
  eg: "linear-gradient(180deg, oklch(0.55 0.22 27) 0 33.3%, oklch(1 0 0) 33.3% 66.6%, oklch(0.15 0 0) 66.6%)",
  dz: "linear-gradient(90deg, oklch(1 0 0) 0 50%, oklch(0.5 0.14 150) 50%)",
  ae: "linear-gradient(90deg, oklch(0.55 0.22 27) 0 28%, transparent 28%), linear-gradient(180deg, oklch(0.5 0.14 150) 0 33.3%, oklch(1 0 0) 33.3% 66.6%, oklch(0.15 0 0) 66.6%)",
  jo: "linear-gradient(180deg, oklch(0.15 0 0) 0 33.3%, oklch(1 0 0) 33.3% 66.6%, oklch(0.5 0.14 150) 66.6%)",
};
const flagName: Record<Country, string> = { eg: "مصر", dz: "الجزائر", ae: "الإمارات", jo: "الأردن" };

export function Flag({ country }: { country: Country }) {
  return (
    <span
      role="img"
      aria-label={flagName[country]}
      className="inline-block h-[16px] w-[24px] shrink-0 overflow-hidden rounded-[3px] shadow-sm ring-1 ring-ink/10"
      style={{ background: flagBg[country] }}
    />
  );
}

export function Equalizer() {
  return (
    <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
      {[0, 0.25, 0.5].map((d) => (
        <span key={d} className="eq-bar h-full w-[3px] rounded-sm bg-gold" style={{ animationDelay: `${d}s` }} />
      ))}
    </span>
  );
}

export function LetterTile({ letter, className = "" }: { letter: string; className?: string }) {
  return (
    <span className={`grid place-items-center bg-linear-to-b from-leaf to-teal-deep font-title text-on-media ${className}`} aria-hidden="true">
      {letter}
    </span>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-[17px] font-bold leading-tight text-ink">{children}</h2>
      {action}
    </div>
  );
}

export function EmptyPanel({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-chip/60 px-4 py-3 text-center ring-1 ring-chip-border/50">
      <img src={emptyArt} alt="" loading="lazy" className="h-14 w-auto opacity-90" />
      <p className="text-[13px] text-ink-soft">{text}</p>
    </div>
  );
}

// Account level comes from the real profiles.level field; no synthetic badge count is shown.

/** Earned account badges displayed transparently directly beneath the public ID. */
export function UserBadges({ className = "", level = 0, userId }: { className?: string; vip?: number; level?: number; userId?: string }) {
  const earned = useQuery({
    queryKey: ["profile-earned-badges", userId ?? ""],
    queryFn: () => fetchUserBadges(userId!),
    enabled: !!userId,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  }).data ?? [];
  if (level <= 0 && earned.length === 0) return null;
  return (
    <ul className={`flex flex-wrap items-center gap-1.5 ${className}`} aria-label="شارات الحساب">
      {level > 0 ? (
        <li
          className="flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-bold text-white ring-1 ring-white/30 shadow-sm"
          aria-label={`المستوى ${level}`}
          style={{
            background: [
              "linear-gradient(135deg,#64748b,#334155)",
              "linear-gradient(135deg,#0ea5e9,#075985)",
              "linear-gradient(135deg,#10b981,#065f46)",
              "linear-gradient(135deg,#8b5cf6,#5b21b6)",
              "linear-gradient(135deg,#ec4899,#9d174d)",
              "linear-gradient(135deg,#f97316,#9a3412)",
              "linear-gradient(135deg,#eab308,#854d0e)",
              "linear-gradient(135deg,#06b6d4,#155e75)",
              "linear-gradient(135deg,#6366f1,#312e81)",
              "linear-gradient(135deg,#ef4444,#991b1b)",
            ][(Math.max(1, level) - 1) % 10],
          }}
        >
          <WealthEmblem level={level} className="size-4" />
          {level}
        </li>
      ) : null}
      {earned.map((badge) => (
        <li key={badge.id} title={badge.name} className="flex h-6 max-w-full items-center gap-1 rounded-full bg-white/10 px-2 text-[10px] font-semibold text-on-media ring-1 ring-white/20 backdrop-blur-sm">
          {badge.url ? (
            <img src={badge.url} alt="" loading="lazy" decoding="async" className="size-4 shrink-0 object-contain" />
          ) : (
            <span aria-hidden="true" className="text-gold-light">★</span>
          )}
          <span className="max-w-24 truncate">{badge.name}</span>
        </li>
      ))}
    </ul>
  );
}


let profileFrameChannel: ReturnType<typeof supabase.channel> | null = null;
const profileFrameListeners = new Set<(userId?: string) => void>();

function subscribeToProfileFrameChanges(listener: (userId?: string) => void) {
  profileFrameListeners.add(listener);
  if (!profileFrameChannel) {
    profileFrameChannel = supabase.channel("equipped-profile-frames-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "user_items" }, (payload) => {
        const row = (payload.new ?? payload.old) as { user_id?: string };
        if (row?.user_id) profileFrameListeners.forEach((notify) => notify(row.user_id));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_catalog" }, () => profileFrameListeners.forEach((notify) => notify()))
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, () => profileFrameListeners.forEach((notify) => notify()))
      .subscribe();
  }
  return () => {
    profileFrameListeners.delete(listener);
    if (profileFrameListeners.size === 0 && profileFrameChannel) {
      const channel = profileFrameChannel;
      profileFrameChannel = null;
      void supabase.removeChannel(channel);
    }
  };
}

/** Shared profile avatar: every viewer resolves the same equipped frame from Supabase. */
export function ProfileAvatar({ userId, src, className = "size-6", imageClassName = "" }: { userId?: string | null; src: string; className?: string; imageClassName?: string }) {
  const queryClient = useQueryClient();
  const frame = useQuery({ queryKey: ["profile-frame", userId], queryFn: () => fetchFrame(userId!), enabled: !!userId, staleTime: 60_000 }).data ?? null;
  useEffect(() => {
    if (!userId) return;
    return subscribeToProfileFrameChanges((changedUserId) => {
      if (!changedUserId || changedUserId === userId) {
        void queryClient.invalidateQueries({ queryKey: ["profile-frame", userId] });
      }
    });
  }, [queryClient, userId]);
  return <span className={"relative inline-block shrink-0 " + className}><img src={src} alt="" loading="lazy" className={"size-full rounded-full object-cover " + imageClassName} /><AvatarFrame asset={frame} /></span>;
}

/** A family's logo, or its first letter on a tile when it has none. */
export function FamilyLogo({ url, name, className = "" }: { url: string | null | undefined; name: string; className?: string }) {
  return url ? (
    <img src={url} alt="" referrerPolicy="no-referrer" loading="lazy" className={`shrink-0 object-cover ${className}`} />
  ) : (
    <LetterTile letter={name.trim().charAt(0) || "ع"} className={`shrink-0 ${className}`} />
  );
}

/** One shared name treatment for every profile surface in the app. */
export function UserDisplayName({ name, vip = 0, className = "" }: { name: string; vip?: number; className?: string }) {
  const cleanName = name.trim() || "مستخدم";
  return (
    <span
      className={`block min-w-0 max-w-full truncate text-center font-semibold leading-tight text-gold-light drop-shadow-[0_1px_2px_rgba(0,0,0,.85)] ${className}`}
      dir="auto"
      title={cleanName}
      style={{ color: "#f5d27a" }}
    >
      {cleanName}
    </span>
  );
}




/** The equipped picture frame drawn around an avatar; the parent must be relative. */
export function AvatarFrame({ asset }: { asset: ProfileCatalogAsset | null }) {
  if (!asset?.url) return null;
  const mime = String(asset.mimeType ?? "").toLowerCase();
  const mediaClass = "pointer-events-none absolute -inset-[18%] z-10 size-[136%]";
  if (mime.includes("svga") || asset.url.toLowerCase().includes(".svga")) {
    return <SvgaAssetPlayer src={asset.url} className={mediaClass} loops={0} muteAudio contentMode="AspectFit" />;
  }
  if (mime.startsWith("video/")) {
    return <video src={asset.url} autoPlay muted loop playsInline preload="metadata" className={mediaClass + " object-contain"} />;
  }
  return <img src={asset.url} alt="" loading="lazy" decoding="async" className={mediaClass + " object-contain"} />;
}
