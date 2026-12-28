import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import emptyArt from "@/assets/empty.webp";
import defaultAvatar from "@/assets/avatar.jpg.asset.json";
import { WealthEmblem } from "./wealth-emblem";
import { wealthTier } from "@/lib/wealth-catalog";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { fetchFrame, fetchUserBadges, type ProfileCatalogAsset } from "@/lib/rooms-data";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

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

// Account level comes from the real profiles.level field; no synthetic badge count is shown.

/** Display earned badges at the same visual size as the account level emblem. */
export function UserBadges({ className = "", level = 0, userId }: { className?: string; vip?: number; level?: number; userId?: string }) {
  const earned = useQuery({
    queryKey: ["profile-earned-badges", userId ?? ""],
    queryFn: () => fetchUserBadges(userId!),
    enabled: !!userId,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  }).data ?? [];
  if (level <= 0 && earned.length === 0) return null;
  const tier = wealthTier(level);
  const levelStyle = level > 0 ? {
    backgroundColor: `oklch(0.38 ${tier.chroma.toFixed(3)} ${tier.hue})`,
    border: `1px solid oklch(0.78 ${(tier.chroma * 0.8).toFixed(3)} ${tier.hue})`,
  } : undefined;
  return (
    <ul className={`flex flex-wrap items-center gap-1.5 ${className}`} aria-label="المستوى والشارات">
      {level > 0 ? (
        <li
          className="flex h-6 items-center gap-0.5 rounded-full px-1 text-xs font-bold text-white shadow-sm"
          style={levelStyle}
          aria-label={`المستوى ${level}`}
          title={`المستوى ${level}`}
        >
          <WealthEmblem level={level} className="size-5" />
          <span>{level}</span>
        </li>
      ) : null}
      {earned.map((badge) => (
        <li key={badge.id} title={badge.name} aria-label={badge.name} className="grid size-12 shrink-0 place-items-center">
          {badge.url ? (
            <img src={badge.url} alt={badge.name} loading="lazy" decoding="async" className="size-12 object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,.45)]" />
          ) : null}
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
  return <span className={"relative inline-block shrink-0 " + className}><img src={src || defaultAvatar.url} alt="" loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = defaultAvatar.url; }} className={"size-full rounded-full object-cover " + imageClassName} /><AvatarFrame asset={frame} /></span>;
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
  const [nameColor, setNameColor] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const key = String(uid ?? "").trim();
    if (!key) { setNameColor(null); return; }
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key);
    const lookup = supabase.from("profiles").select("name_color").eq(uuid ? "id" : "uid", uuid ? key : Number(key)).maybeSingle();
    void lookup.then(({ data, error }) => {
      if (active) setNameColor(!error && data?.name_color ? data.name_color : null);
    }).catch(() => { if (active) setNameColor(null); });
    return () => { active = false; };
  }, [uid]);
  return (
    <span className={`block min-w-0 max-w-full truncate text-center font-semibold leading-tight text-gold-light drop-shadow-[0_1px_2px_rgba(0,0,0,.85)] ${className}`} dir="auto" title={cleanName} style={nameColor ? { color: nameColor } : undefined}>
      {cleanName}
    </span>
  );
}




/** Public account ID with its dashboard-controlled color. */
export function UserPublicId({ uid, className = "" }: { uid: string | number; className?: string }) {
  const [idColor, setIdColor] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const value = String(uid).trim();
    if (!value) return;
    void supabase.from("profiles").select("id_color").eq("uid", Number(value)).maybeSingle()
      .then(({ data, error }) => { if (active) setIdColor(!error && data?.id_color ? data.id_color : null); })
      .catch(() => { if (active) setIdColor(null); });
    return () => { active = false; };
  }, [uid]);
  return <span dir="ltr" className={className} style={idColor ? { color: idColor } : undefined}>UID:{uid}</span>;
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
