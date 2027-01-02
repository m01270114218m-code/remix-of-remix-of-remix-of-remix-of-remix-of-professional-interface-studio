import { useEffect, useRef } from "react";

let playerLibrary: Promise<void> | null = null;
const videoItemCache = new Map<string, Promise<any>>();

function loadVideoItem(src: string, host: HTMLElement, SVGA: any): Promise<any> {
  const cached = videoItemCache.get(src);
  if (cached) {
    videoItemCache.delete(src);
    videoItemCache.set(src, cached);
    return cached;
  }
  const pending = new Promise<any>((resolve, reject) => {
    const parser = new SVGA.Parser(host);
    parser.load(src, resolve, reject);
  });
  videoItemCache.set(src, pending);
  if (videoItemCache.size > 40) {
    const oldest = videoItemCache.keys().next().value;
    if (oldest) videoItemCache.delete(oldest);
  }
  void pending.catch(() => {
    if (videoItemCache.get(src) === pending) videoItemCache.delete(src);
  });
  return pending;
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-svga-src="${src}"]`);
    if (existing?.dataset.loaded === "true") return resolve();
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("تعذر تحميل مشغل SVGA")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.svgaSrc = src;
    script.onload = () => { script.dataset.loaded = "true"; resolve(); };
    script.onerror = () => { script.remove(); reject(new Error("تعذر تحميل مشغل SVGA")); };
    document.head.appendChild(script);
  });
}

function ensurePlayerLibrary() {
  if (!playerLibrary) {
    playerLibrary = (async () => {
      await Promise.all([
        loadScript("https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js"),
        loadScript("https://cdn.jsdelivr.net/npm/howler@2.2.4/dist/howler.min.js"),
        loadScript("https://cdn.jsdelivr.net/npm/svgaplayerweb@2.3.2/build/svga.min.js"),
      ]);
    })().catch((error) => {
      playerLibrary = null;
      throw error;
    });
  }
  return playerLibrary;
}

export function SvgaAssetPlayer({ src, className = "", loops = 1, staticFrame = false, muteAudio = false, contentMode = "AspectFit", naturalSize = false, dynamicImage, dynamicImageKey, dynamicText, dynamicTextKey, onFinished, onDuration }: { src: string; className?: string; loops?: number; staticFrame?: boolean; muteAudio?: boolean; contentMode?: "AspectFill" | "AspectFit"; naturalSize?: boolean; dynamicImage?: string; dynamicImageKey?: string; dynamicText?: string; dynamicTextKey?: string; onFinished?: () => void; onDuration?: (durationMs: number) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const onFinishedRef = useRef(onFinished);
  const onDurationRef = useRef(onDuration);
  useEffect(() => { onFinishedRef.current = onFinished; onDurationRef.current = onDuration; }, [onFinished, onDuration]);

  useEffect(() => {
    let cancelled = false;
    let player: any;
    void ensurePlayerLibrary().then(async () => {
      if (cancelled || !host.current) return;
      const SVGA = (window as any).SVGA;
      if (!SVGA?.Player || !SVGA?.Parser) throw new Error("مشغل SVGA غير متاح");
      player = new SVGA.Player(host.current);
      // SVGA's resize routine owns the canvas transform; anchor it once to avoid
      // applying a second scale and shifting the artwork.
      const drawingCanvas = host.current.querySelector("canvas");
      if (drawingCanvas) {
        drawingCanvas.style.position = "absolute";
        drawingCanvas.style.left = "0";
        drawingCanvas.style.top = "0";
        drawingCanvas.style.display = "block";
        drawingCanvas.style.transformOrigin = "50% 50%";
      }
      player.setClipsToBounds?.(false);
      player.loops = loops;
      player.clearsAfterStop = !staticFrame;
      if (muteAudio) player.setVolume?.(0);
      // Parse each signed asset once and share the parsed item across recipients.
      const videoItem = await loadVideoItem(src, host.current, SVGA);
      if (cancelled || !host.current) return;
      if (cancelled || !host.current) return;
      // Install the original SVGA template first, then replace its own named
      // dynamic slots. Keep the avatar URL unchanged so GIF/animated WebP
      // sources are not converted to a still image before reaching the player.
      player.setVideoItem(videoItem);
      // Keep the preview surface measurable in compact admin asset cards.
      host.current.style.display = "block";
      host.current.style.width = "100%";
      host.current.style.height = "100%";
      host.current.style.minWidth = "1px";
      host.current.style.minHeight = "1px";
      // SVGA exports can differ in key casing or naming between level tiers.
      // Resolve the placeholder against each file's own image map instead of
      // assuming every original animation uses one hard-coded key.
      const imageKeys = Object.keys(videoItem?.images ?? {});
      const resolveSlot = (preferred: string, aliases: string[]) => {
        const candidates = [preferred, ...aliases].filter(Boolean);
        for (const candidate of candidates) {
          const match = imageKeys.find((key: string) => key.toLowerCase() === candidate.toLowerCase());
          if (match) return match;
        }
        return null;
      };
      const avatarSlot = dynamicImageKey
        ? resolveSlot(dynamicImageKey, ["avatar", "userAvatar", "user_avatar", "profile", "profileAvatar", "photo", "userPhoto", "head", "face"])
        : null;
      // Entry templates often expose the name slot under one of several
      // common keys. Resolve it even when callers provide only dynamicText;
      // otherwise the embedded demo name remains visible in the animation.
      const nameSlot = resolveSlot(dynamicTextKey || "name", [
        "name", "userName", "username", "user_name", "nickname", "nickName", "text", "user",
      ]);
      if (dynamicImage && avatarSlot) player.setImage(dynamicImage, avatarSlot);
      else if (dynamicImage) console.warn("[SVGA] No avatar placeholder found", { src, imageKeys });
      // Replace the template's demo text with the account's real display name.
      if (dynamicText && nameSlot) {
        player.setText({
          text: dynamicText,
          family: "Arial, Tahoma, sans-serif",
          size: "24px",
          color: "#ffffff",
          offset: { x: 0, y: 0 },
        }, nameSlot);
      } else if (dynamicText) {
        console.warn("[SVGA] No name placeholder found", { src, imageKeys });
      }
      const frameCount = Number(videoItem?.frames ?? videoItem?.framesCount ?? 0);
      const frameRate = Number(videoItem?.FPS ?? videoItem?.fps ?? videoItem?.frameRate ?? 20);
      if (frameCount > 0 && frameRate > 0) onDurationRef.current?.((frameCount / frameRate) * 1000);
      if (naturalSize) {
        const size = videoItem?.videoSize ?? videoItem?.size;
        const width = Number(size?.width ?? size?.[0] ?? 0);
        const height = Number(size?.height ?? size?.[1] ?? 0);
        if (width > 0 && height > 0) {
          host.current.style.width = "100%";
          host.current.style.aspectRatio = `${width} / ${height}`;
        }
      }
      player.setContentMode?.(contentMode);
      if (onFinishedRef.current && typeof player.onFinished === "function") player.onFinished(() => onFinishedRef.current?.());
      if (staticFrame && typeof player.stepToFrame === "function") {
        const rawFrames = videoItem?.frames;
        const frameCount = Array.isArray(rawFrames) ? rawFrames.length : Number(rawFrames ?? videoItem?.framesCount ?? 1);
        player.stepToFrame(frameCount > 1 ? 1 : 0);
        player.stopAnimation?.();
      } else {
        player.startAnimation();
      }
    }).catch((error) => {
      if (!cancelled) console.error("[SVGA] Player initialization failed", error);
    });
    return () => {
      cancelled = true;
      try { player?.stopAnimation(); } catch { /* player may not have started */ }
      try { player?.clearDynamicObjects(); } catch { /* optional cleanup */ }
      try { player?.clear(); } catch { /* optional cleanup */ }
    };

  }, [src, loops, staticFrame, muteAudio, contentMode, naturalSize, dynamicImage, dynamicImageKey, dynamicText, dynamicTextKey]);

  return <div ref={host} className={`overflow-visible ${className}`} aria-label="رسوم متحركة SVGA" />;
}
