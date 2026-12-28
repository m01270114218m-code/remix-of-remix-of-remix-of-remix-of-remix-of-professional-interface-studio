import { useEffect, useState, type ReactNode } from "react";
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
type ProfileColors = { name_color: string | null; id_color: string | null };
const profileColorCache = new Map<string, ProfileColors>();
const profileColorRequests = new Map<string, Promise<ProfileColors>>();
function useProfileColors(uid: string) {
  const [colors, setColors] = useState<ProfileColors>(() => profileColorCache.get(uid) ?? { name_color: null, id_color: null });
  useEffect(() => {
    let active = true;
    const cached = profileColorCache.get(uid);
    if (cached) { setColors(cached); return () => { active = false; }; }
    let request = profileColorRequests.get(uid);
    if (!request) {
      request = (async () => {
        const isAuthId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uid);
        const { data, error } = await supabase.from("profiles").select("name_color,id_color").eq(isAuthId ? "id" : "uid", isAuthId ? uid : Number(uid)).maybeSingle();
        if (error) throw error;
        const result = { name_color: data?.name_color ?? null, id_color: data?.id_color ?? null };
        profileColorCache.set(uid, result);
        return result;
      })();
      profileColorRequests.set(uid, request);
      request.finally(() => profileColorRequests.delete(uid)).catch(() => {});
    }
    request.then((result) => { if (active) setColors(result); }).catch((error) => console.warn("[profile-colors] Could not load colors", error));
    return () => { active = false; };
  }, [uid]);
  return colors;
}
export function SpecialId({ uid, sid, className = "" }: { uid: string; sid: string | null; className?: string }) {
  const colors = useProfileColors(uid);
  return <span className={className} dir="ltr" style={colors.id_color ? { color: colors.id_color } : undefined}>{sid || uid}</span>;
}
export function UserName({ uid, name, className = "" }: { uid: string; name: string; className?: string }) {
  const colors = useProfileColors(uid);
  return <span className={className} data-user-id={uid} style={colors.name_color ? { color: colors.name_color } : undefined}>{name}</span>;
}