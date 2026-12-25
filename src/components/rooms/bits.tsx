import type { ReactNode } from "react";
import { Medal } from "lucide-react";
import { useEffect, useRef } from "react";

import emptyArt from "@/assets/empty.webp";
import { WealthEmblem } from "./wealth-emblem";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { fetchFrame, type ProfileCatalogAsset } from "@/lib/rooms-data";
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

// Levels and badges are not earned anywhere yet, so every account starts at zero.
const LEVEL: number = 0;
const BADGES: number = 0;

const badgePill = "flex h-5 items-center gap-1 rounded-full bg-teal px-2 text-xs font-bold text-on-media";

/** The level pill shown beside a user's ID, followed by VIP and badges once the account has any. */
export function UserBadges({ className = "", vip: VIP = 0 }: { className?: string; vip?: number }) {
  return (
    <ul className={`flex flex-wrap items-center gap-1.5 ${className}`} aria-label="المستوى والشارات">
      <li className="flex h-5 items-center gap-1.5 rounded-full bg-ink-soft/60 pe-2 ps-0.5 text-xs font-bold text-on-media" aria-label={`المستوى ${LEVEL}`}>
        <WealthEmblem level={LEVEL} className="size-4" />
        {LEVEL}
      </li>
      {VIP > 0 ? (
        <li className="vip-plate flex h-5 items-center rounded-full px-2 text-[11px] font-black tracking-wide text-on-media" aria-label={`لقب VIP${VIP}`} dir="ltr">
          VIP{VIP}
        </li>
      ) : null}
      {BADGES > 0 ? (
        <li className={badgePill} aria-label={`الشارات ${BADGES}`}>
          <Medal className="size-3.5" />
          {BADGES}
        </li>
      ) : null}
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
      style={vip > 0 ? {
        color: "transparent",
        backgroundImage: "linear-gradient(100deg,#fff4c2 0%,#f5d06b 28%,#fff9dc 52%,#d9a83e 76%,#fff0b2 100%)",
        backgroundClip: "text",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
      } : { color: "#f5d27a" }}
    >
      {cleanName}
    </span>
  );
}



function MeasuredSvgaFrame({ src, className }: { src: string; className: string }) {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let samples = 0;
    let attempts = 0;
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = -1;
    let maxY = -1;
    const timer = window.setInterval(() => {
      const hostElement = host.current;
      const canvas = hostElement?.querySelector("canvas");
      if (!hostElement || !canvas || !canvas.width || !canvas.height) {
        if (++attempts >= 40) window.clearInterval(timer);
        return;
      }
      try {
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let frameMinX = canvas.width;
        let frameMinY = canvas.height;
        let frameMaxX = -1;
        let frameMaxY = -1;
        for (let y = 0; y < canvas.height; y += 2) {
          for (let x = 0; x < canvas.width; x += 2) {
            if (pixels[(y * canvas.width + x) * 4 + 3] > 18) {
              frameMinX = Math.min(frameMinX, x);
              frameMinY = Math.min(frameMinY, y);
              frameMaxX = Math.max(frameMaxX, x);
              frameMaxY = Math.max(frameMaxY, y);
            }
          }
        }
        if (frameMaxX >= frameMinX && frameMaxY >= frameMinY) {
          minX = Math.min(minX, frameMinX);
          minY = Math.min(minY, frameMinY);
          maxX = Math.max(maxX, frameMaxX);
          maxY = Math.max(maxY, frameMaxY);
        }
        samples += 1;
        attempts += 1;
        if (samples < 12 && attempts < 40) return;
        window.clearInterval(timer);
        if (maxX < minX || maxY < minY) return;
        const hostRect = hostElement.getBoundingClientRect();
        const canvasRect = canvas.getBoundingClientRect();
        const width = hostElement.clientWidth;
        const height = hostElement.clientHeight;
        if (!width || !height || !canvasRect.width || !canvasRect.height) return;
        const sx = canvasRect.width / canvas.width;
        const sy = canvasRect.height / canvas.height;
        const offsetX = canvasRect.left - hostRect.left;
        const offsetY = canvasRect.top - hostRect.top;
        const contentWidth = (maxX - minX + 1) * sx;
        const contentHeight = (maxY - minY + 1) * sy;
        const scale = Math.max(width / contentWidth, height / contentHeight);
        const left = (width - contentWidth * scale) / 2 - (offsetX + minX * sx) * scale;
        const top = (height - contentHeight * scale) / 2 - (offsetY + minY * sy) * scale;
        canvas.style.transformOrigin = "0 0";
        canvas.style.transform = "translate(" + left + "px," + top + "px) scale(" + scale + ")";
      } catch (error) {
        console.warn("[avatar-frame] SVGA alpha bounds unavailable; keeping AspectFill alignment", error);
        window.clearInterval(timer);
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [src]);
  return (
    <span ref={host} className={className}>
      <SvgaAssetPlayer src={src} className="absolute inset-0 size-full" loops={0} muteAudio />
    </span>
  );
}

/** The bought picture frame drawn around an avatar; the parent must be `relative`. */
export function AvatarFrame({ asset }: { asset: ProfileCatalogAsset | null }) {
  if (!asset) return null;
  const frameClass = "pointer-events-none absolute left-1/2 top-1/2 z-20 h-[112%] w-[112%] max-w-none -translate-x-1/2 -translate-y-1/2 overflow-visible";
  if (asset.mimeType.includes("svga")) return <MeasuredSvgaFrame src={asset.url} className={frameClass} />;
  if (asset.mimeType.startsWith("video/")) return <video src={asset.url} autoPlay loop muted playsInline className={frameClass + " object-fill"} />;
  if (asset.mimeType.startsWith("audio/")) return null;
  return <img src={asset.url} alt="" loading="eager" decoding="async" className={frameClass + " object-contain"} />;
}
