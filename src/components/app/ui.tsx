import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { X } from "lucide-react";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string; dark?: boolean; transparent?: boolean }) {
  if (!open) return null;
  return <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-2 sm:items-center" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section role="dialog" aria-modal="true" aria-label={title ?? "لوحة"} className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card text-card-foreground shadow-2xl"><header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-4 py-3"><h2 className="font-bold">{title ?? ""}</h2><button type="button" onClick={onClose} aria-label="إغلاق" className="grid size-9 place-items-center rounded-full bg-secondary"><X className="size-5" /></button></header>{children}</section></div>;
}
export function Media({ src, mime = "", alt = "", className = "", controls = false, muted, loop = true, autoPlay = false }: { src: string; mime?: string | null; alt?: string; className?: string; controls?: boolean; muted?: boolean; loop?: boolean; autoPlay?: boolean; transparentColor?: string | null; colorTolerance?: number }) {
  const kind = String(mime ?? "").toLowerCase();
  if (kind.includes("svga")) return <SvgaAssetPlayer src={src} className={className} loops={loop ? 0 : 1} muteAudio={muted ?? true} />;
  if (kind.startsWith("video/")) return <video src={src} aria-label={alt} className={className} controls={controls} muted={muted} loop={loop} autoPlay={autoPlay} playsInline />;
  if (kind.startsWith("audio/")) return <audio src={src} aria-label={alt} className={className} controls={controls} muted={muted} loop={loop} autoPlay={autoPlay} />;
  if (kind === "application/pdf") return <iframe src={src} title={alt || "معاينة PDF"} className={className} />;
  return <img src={src} alt={alt} className={className} loading="lazy" />;
}
type NameGradient = { enabled?: boolean; colors?: string[]; direction?: "horizontal" | "vertical" | "diagonal" | "radial"; animation?: "shift" | "flow" | "pulse" | "none"; speed?: number } | null;
type ProfileColors = { name_color: string | null; id_color: string | null; name_gradient: NameGradient; special_id: string | null };
const profileColorCache = new Map<string, ProfileColors>();
const profileColorRequests = new Map<string, Promise<ProfileColors>>();
const profileColorListeners = new Map<string, Set<(value: ProfileColors) => void>>();
let profileColorChannel: ReturnType<typeof supabase.channel> | null = null;
let profileColorChannelStarting = false;
const emptyProfileColors: ProfileColors = { name_color: null, id_color: null, name_gradient: null, special_id: null };
function publishProfileColors(keys: string[], value: ProfileColors) {
  for (const key of keys.filter(Boolean)) {
    profileColorCache.set(key, value);
    profileColorListeners.get(key)?.forEach(listener => listener(value));
  }
}
function ensureProfileColorRealtime() {
  // Keep one channel instance and register every callback before subscribe().
  if (profileColorChannel || profileColorChannelStarting) return;
  profileColorChannelStarting = true;
  const channel = supabase.channel("yaman-profile-name-colors");
  channel.on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, (payload: any) => {
    const row = payload.new as Record<string, any> | undefined;
    const old = payload.old as Record<string, any> | undefined;
    const keys = [row?.id, row?.uid, row?.public_id, row?.special_id, old?.id, old?.uid, old?.public_id, old?.special_id]
      .filter(value => value !== null && value !== undefined && String(value).trim() !== "")
      .map(String);
    if (!row || payload.eventType === "DELETE") {
      for (const key of keys) {
        profileColorCache.delete(key);
        profileColorListeners.get(key)?.forEach(listener => listener(emptyProfileColors));
      }
      return;
    }
    publishProfileColors(keys, {
      name_color: typeof row.name_color === "string" ? row.name_color : null,
      id_color: typeof row.id_color === "string" ? row.id_color : null,
      name_gradient: row.name_gradient && typeof row.name_gradient === "object" ? row.name_gradient as NameGradient : null,
      special_id: row.special_id !== null && row.special_id !== undefined && String(row.special_id).trim() !== "" ? String(row.special_id) : null,
    });
  });
  profileColorChannel = channel;
  // Keep initialization locked until Supabase confirms the subscription state.
  // This prevents concurrent name/ID components from trying to attach callbacks
  // to a channel while its subscribe transition is still in progress.
  void channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      profileColorChannelStarting = false;
      return;
    }
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
      profileColorChannelStarting = false;
      if (profileColorChannel === channel) profileColorChannel = null;
      void supabase.removeChannel(channel);
    }
  });
}
function useProfileColors(uid: string) {
  const [colors, setColors] = useState<ProfileColors>(() => profileColorCache.get(uid) ?? emptyProfileColors);
  useEffect(() => {
    let active = true;
    ensureProfileColorRealtime();
    const listener = (value: ProfileColors) => { if (active) setColors(value); };
    const listeners = profileColorListeners.get(uid) ?? new Set<(value: ProfileColors) => void>();
    listeners.add(listener);
    profileColorListeners.set(uid, listeners);
    const cached = profileColorCache.get(uid);
    if (cached) {
      setColors(cached);
    } else {
      setColors(emptyProfileColors);
      let request = profileColorRequests.get(uid);
      if (!request) {
        request = (async () => {
          const isAuthId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uid);
          const { data, error } = await (supabase as any).from("profiles").select("id,uid,public_id,special_id,name_color,id_color,name_gradient").eq(isAuthId ? "id" : "uid", isAuthId ? uid : Number(uid)).maybeSingle();
          if (error) throw error;
          const result: ProfileColors = {
            name_color: data?.name_color ?? null,
            id_color: data?.id_color ?? null,
            name_gradient: (data as any)?.name_gradient ?? null,
            special_id: data?.special_id !== null && data?.special_id !== undefined && String(data.special_id).trim() !== "" ? String(data.special_id) : null,
          };
          if (data) publishProfileColors([uid, data.id, data.uid, data.public_id, data.special_id].filter(v => v !== null && v !== undefined).map(String), result);
          return result;
        })();
        profileColorRequests.set(uid, request);
        request.finally(() => profileColorRequests.delete(uid)).catch(() => {});
      }
      request.then(result => { if (active) setColors(result); })
        .catch(error => console.warn("[profile-colors] Could not load colors", error));
    }
    return () => {
      active = false;
      listeners.delete(listener);
      if (!listeners.size) profileColorListeners.delete(uid);
    };
  }, [uid]);
  return colors;
}
export function SpecialId({ uid, sid, className = "" }: { uid: string; sid: string | null; className?: string }) {
  const colors = useProfileColors(uid);
  const gradient = colors.name_gradient;
  const validColors = Array.isArray(gradient?.colors) ? gradient.colors.filter((color): color is string => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)).slice(0, 4) : [];
  const enabled = !!gradient?.enabled && !!(gradient as any)?.id_enabled && validColors.length >= 2;
  const direction = gradient?.direction === "vertical" ? "180deg" : gradient?.direction === "diagonal" ? "135deg" : gradient?.direction === "radial" ? "radial" : "90deg";
  const backgroundImage = direction === "radial" ? `radial-gradient(circle, ${validColors.join(", ")})` : `linear-gradient(${direction}, ${validColors.join(", ")})`;
  const animation = enabled && gradient?.animation && gradient.animation !== "none" ? `yaman-name-gradient yaman-gradient-${gradient.animation}` : "";
  const style: CSSProperties = enabled
    ? { backgroundImage, backgroundSize: gradient?.animation === "pulse" ? "100% 100%" : "220% 220%", backgroundClip: "text", WebkitBackgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent", ["--yaman-gradient-duration" as string]: `${Math.max(0.4, Math.min(10, Number(gradient?.speed) || 2.5))}s` }
    : colors.id_color ? { color: colors.id_color } : {};
  return <span className={`${className} ${enabled ? animation : ""}`.trim()} dir="ltr" style={style}>{sid?.startsWith("UID:") ? `UID:${colors.special_id || uid}` : (colors.special_id || sid || uid)}</span>;
}
export function UserName({ uid, name, className = "" }: { uid: string; name: string; className?: string }) {
  const colors = useProfileColors(uid);
  const gradient = colors.name_gradient;
  const validColors = Array.isArray(gradient?.colors) ? gradient.colors.filter((color): color is string => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)).slice(0, 4) : [];
  const enabled = !!gradient?.enabled && validColors.length >= 2;
  const direction = gradient?.direction === "vertical" ? "180deg" : gradient?.direction === "diagonal" ? "135deg" : gradient?.direction === "radial" ? "radial" : "90deg";
  const backgroundImage = direction === "radial"
    ? `radial-gradient(circle, ${validColors.join(", ")})`
    : `linear-gradient(${direction}, ${validColors.join(", ")})`;
  const animation = enabled && gradient?.animation && gradient.animation !== "none" ? `yaman-name-gradient yaman-gradient-${gradient.animation}` : enabled ? "yaman-name-gradient" : "";
  const style: CSSProperties = enabled
    ? { backgroundImage, backgroundSize: gradient?.animation === "pulse" ? "100% 100%" : "220% 220%", backgroundClip: "text", WebkitBackgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent", ["--yaman-gradient-duration" as string]: `${Math.max(0.4, Math.min(10, Number(gradient?.speed) || 2.5))}s` }
    : colors.name_color ? { color: colors.name_color } : {};
  return <span className={`${className} ${animation}`.trim()} data-user-id={uid} style={style}>{name}</span>;
}