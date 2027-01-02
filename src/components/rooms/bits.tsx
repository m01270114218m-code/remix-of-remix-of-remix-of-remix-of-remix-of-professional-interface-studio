import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import emptyArt from "@/assets/empty.webp";
import defaultAvatar from "@/assets/avatar.jpg.asset.json";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { fetchFrame, fetchUserBadges, type ProfileCatalogAsset } from "@/lib/rooms-data";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { UserName, SpecialId } from "@/components/app/ui";
import { UserAccountLevels } from "./user-account-levels";
import { fetchProfileLevelExperience } from "@/lib/rooms-data";
import { levelIconIndex } from "@/lib/level";
import { levelAssetOrNull } from "@/lib/level-assets";
import { GAME_TITLES } from "@/lib/level";

export type Country = "eg" | "dz" | "ae" | "jo" | "ye" | "sa" | "iq" | "ma" | "bh" | "sd" | "so" | "kw" | "tr" | "tn" | "km" | "dj" | "sy" | "om" | "ps" | "qa" | "lb" | "ly" | "mr";

const flagEmoji: Record<Country, string> = {
  eg: "🇪🇬",
  dz: "🇩🇿",
  ae: "🇦🇪",
  jo: "🇯🇴",
  ye: "🇾🇪",
  sa: "🇸🇦",
  iq: "🇮🇶",
  ma: "🇲🇦",
  bh: "🇧🇭", sd: "🇸🇩", so: "🇸🇴", kw: "🇰🇼", tr: "🇹🇷", tn: "🇹🇳", km: "🇰🇲", dj: "🇩🇯", sy: "🇸🇾", om: "🇴🇲", ps: "🇵🇸", qa: "🇶🇦", lb: "🇱🇧", ly: "🇱🇾", mr: "🇲🇷",
};
const flagName: Record<Country, string> = {
  eg: "مصر", dz: "الجزائر", ae: "الإمارات", jo: "الأردن",
  ye: "اليمن", sa: "السعودية", iq: "العراق", ma: "المغرب",
  bh: "البحرين", sd: "السودان", so: "الصومال", kw: "الكويت", tr: "تركيا", tn: "تونس", km: "جزر القمر", dj: "جيبوتي", sy: "سوريا", om: "عُمان", ps: "فلسطين", qa: "قطر", lb: "لبنان", ly: "ليبيا", mr: "موريتانيا",
};
const countryAliases: Record<string, Country> = {
  "مصر": "eg", "EG": "eg", "🇪🇬": "eg",
  "الجزائر": "dz", "DZ": "dz", "🇩🇿": "dz",
  "الإمارات": "ae", "الامارات": "ae", "الإمارات العربية المتحدة": "ae", "AE": "ae", "🇦🇪": "ae",
  "الأردن": "jo", "الاردن": "jo", "JO": "jo", "🇯🇴": "jo",
  "اليمن": "ye", "YE": "ye", "🇾🇪": "ye",
  "السعودية": "sa", "SA": "sa", "🇸🇦": "sa",
  "العراق": "iq", "IQ": "iq", "🇮🇶": "iq",
  "المغرب": "ma", "MA": "ma", "🇲🇦": "ma",
  "البحرين": "bh", "BH": "bh", "🇧🇭": "bh",
  "السودان": "sd", "SD": "sd", "🇸🇩": "sd",
  "الصومال": "so", "SO": "so", "🇸🇴": "so",
  "الكويت": "kw", "KW": "kw", "🇰🇼": "kw",
  "تركيا": "tr", "TR": "tr", "🇹🇷": "tr",
  "تونس": "tn", "TN": "tn", "🇹🇳": "tn",
  "جزر القمر": "km", "KM": "km", "🇰🇲": "km",
  "جيبوتي": "dj", "DJ": "dj", "🇩🇯": "dj",
  "سوريا": "sy", "SY": "sy", "🇸🇾": "sy",
  "عُمان": "om", "عمان": "om", "OM": "om", "🇴🇲": "om",
  "فلسطين": "ps", "PS": "ps", "🇵🇸": "ps",
  "قطر": "qa", "QA": "qa", "🇶🇦": "qa",
  "لبنان": "lb", "LB": "lb", "🇱🇧": "lb",
  "ليبيا": "ly", "LY": "ly", "🇱🇾": "ly",
  "موريتانيا": "mr", "MR": "mr", "🇲🇷": "mr",
};
export function countryFlagCode(value?: string | null): Country | null {
  if (!value) return null;
  return countryAliases[value.trim()] ?? countryAliases[value.trim().toUpperCase()] ?? null;
}

/** One fixed-size flag treatment shared by room, country and profile surfaces. */
export function Flag({ country, className = "" }: { country: Country; className?: string }) {
  return (
    <span
      role="img"
      aria-label={flagName[country]}
      className={`inline-flex h-4 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[3px] text-[18px] leading-none shadow-sm ring-1 ring-ink/10 ${className}`}
    >
      {flagEmoji[country]}
    </span>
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

// Show the four progression emblems first, then only the artwork of badges granted from the admin panel.
export function UserBadges({ className = "", level = 0, userId }: { className?: string; vip?: number; level?: number; userId?: string }) {
  const grantedBadges = useQuery({
    queryKey: ["profile-granted-badges", userId ?? ""],
    queryFn: () => fetchUserBadges(userId!),
    enabled: !!userId,
    staleTime: 60_000,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });
  const badges = (grantedBadges.data ?? []).filter((badge) => !!badge.url);
  const levelExperience = useQuery({
    queryKey: ["public-level-experience", userId ?? ""],
    queryFn: () => fetchProfileLevelExperience(userId!),
    enabled: !!userId,
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const gameXp = Math.max(0, Number(levelExperience.data?.game_xp ?? 0));
  const gameStep = Math.max(1, Number(levelExperience.data?.game_config?.xp_per_level ?? 1_500_000));
  const gameLevel = Math.max(1, Number(levelExperience.data?.game_level) || Math.floor(gameXp / gameStep) + 1);
  const gameTitleIndex = gameXp <= 0 ? 0 : gameLevel >= 100 ? 11 : Math.max(1, Math.ceil(gameLevel / 10));
  const gameTitleAssetIndex = gameXp <= 0 ? 0 : Math.min(10, gameTitleIndex - 1);
  const gameBadge = gameXp > 0 ? levelAssetOrNull("game-title-" + gameTitleAssetIndex + ".png") : null;
  const gameTitleName = GAME_TITLES[gameTitleIndex];

  return (
    <div className={`flex min-w-0 flex-col items-center gap-0.5 ${className}`} aria-label="مستويات الحساب والشارات الممنوحة">
      <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5">
        <UserAccountLevels userId={userId} fallbackLevel={level} />
      </div>
      {gameBadge ? (
        <div className="flex max-w-full items-center justify-center py-0.5" aria-label={`لقب الألعاب: ${gameTitleName}`}>
          <span className="relative inline-flex w-[76px] max-w-full shrink-0 items-center justify-center" title={gameTitleName} dir="rtl" style={{ aspectRatio: "222 / 56" }}>
            <img src={gameBadge} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-fill drop-shadow" />
            <span className="relative z-10 max-w-[62%] truncate text-center text-[10px] font-semibold leading-none text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">{gameTitleName}</span>
          </span>
        </div>
      ) : null}
      {badges.length > 0 ? (
        <ul className="flex max-w-full flex-wrap items-center justify-center gap-1" aria-label="الشارات الممنوحة">
          {badges.map((badge) => (
            <li key={badge.id} className="flex size-11 shrink-0 items-center justify-center">
              <img src={badge.url!} alt="" aria-label="شارة ممنوحة" loading="lazy" decoding="async" className="size-11 object-contain drop-shadow" />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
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
  const frame = useQuery({ queryKey: ["profile-frame", userId], queryFn: () => fetchFrame(userId!), enabled: !!userId, staleTime: 30 * 60_000, refetchInterval: 45 * 60_000 }).data ?? null;
  useEffect(() => {
    if (!userId) return;
    return subscribeToProfileFrameChanges((changedUserId) => {
      if (!changedUserId || changedUserId === userId) {
        void queryClient.invalidateQueries({ queryKey: ["profile-frame", userId] });
      }
    });
  }, [queryClient, userId]);
  return <span className={"relative inline-block shrink-0 " + className}><img src={src || defaultAvatar.url} alt="" loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = defaultAvatar.url; }} className={"absolute inset-[2%] size-[96%] rounded-full object-cover " + imageClassName} /><AvatarFrame asset={frame} /></span>;
}

/** A family's logo, or its first letter on a tile when it has none. */
export function FamilyLogo({ url, name, className = "" }: { url: string | null | undefined; name: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  return url && !failed ? (
    <img src={url} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setFailed(true)} className={`shrink-0 object-cover ${className}`} />
  ) : (
    <LetterTile letter={name.trim().charAt(0) || "ع"} className={`shrink-0 ${className}`} />
  );
}

/** One shared name treatment for every profile surface in the app. */
export function UserDisplayName({ name, vip = 0, className = "", uid }: { name: string; vip?: number; className?: string; uid?: string | number | null }) {
  const cleanName = name.normalize("NFKC").replace(/[\u0640\u23BD\u23AF\u2500-\u257F\uFFFD\u25A1\u25AF\uE000-\uF8FF\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}]/gu, "").replace(/\p{M}/gu, "").replace(/\s+/gu, " ").trim() || "مستخدم";
  const displayClass = `block min-w-0 max-w-full truncate text-center font-semibold leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,.85)] ${className}`;
  if (uid !== null && uid !== undefined && String(uid).trim() !== "") {
    return <UserName uid={String(uid)} name={cleanName} className={displayClass} />;
  }
  return <span className={`${displayClass} text-white`} dir="auto" title={cleanName}>{cleanName}</span>;
}


/** Public account ID with its dashboard-controlled color. */
export function UserPublicId({ uid, className = "" }: { uid: string | number; className?: string }) {
  return <SpecialId uid={String(uid)} sid={`UID:${uid}`} className={className} />;
}

/** The equipped picture frame drawn around an avatar; the parent must be relative. */
export function AvatarFrame({ asset, mic = false }: { asset: ProfileCatalogAsset | null; mic?: boolean }) {
  if (!asset?.url) return null;
  const mime = String(asset.mimeType ?? "").toLowerCase();
  const mediaClass = "pointer-events-none absolute -inset-[34%] z-10 size-[168%]";
  if (mime.includes("svga") || asset.url.toLowerCase().includes(".svga")) {
    return <SvgaAssetPlayer src={asset.url} className={mediaClass} loops={0} muteAudio contentMode="AspectFit" />;
  }
  if (mime.startsWith("video/")) {
    return <video src={asset.url} autoPlay muted loop playsInline preload="metadata" className={mediaClass + " object-contain"} />;
  }
  return <img src={asset.url} alt="" loading="lazy" decoding="async" className={mediaClass + " object-contain"} />;
}
