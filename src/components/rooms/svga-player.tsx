import { useEffect, useRef } from "react";

let playerLibrary: Promise<void> | null = null;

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

export function SvgaAssetPlayer({ src, className = "", loops = 1, staticFrame = false, muteAudio = false, contentMode = "AspectFit", naturalSize = false, onFinished }: { src: string; className?: string; loops?: number; staticFrame?: boolean; muteAudio?: boolean; contentMode?: "AspectFill" | "AspectFit"; naturalSize?: boolean; onFinished?: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const onFinishedRef = useRef(onFinished);
  useEffect(() => { onFinishedRef.current = onFinished; }, [onFinished]);

  useEffect(() => {
    let cancelled = false;
    let player: any;
    let parser: any;
    void ensurePlayerLibrary().then(() => {
      if (cancelled || !host.current) return;
      const SVGA = (window as any).SVGA;
      if (!SVGA?.Player || !SVGA?.Parser) throw new Error("مشغل SVGA غير متاح");
      player = new SVGA.Player(host.current);
      parser = new SVGA.Parser(host.current);
      // SVGA's own resize routine applies a transform matrix to the intrinsic canvas.
      // Anchor that canvas at the host's top-left and keep the library's center transform-origin;
      // do not force CSS width/height, which would apply a second scale and shift avatar frames.
      const drawingCanvas = host.current.querySelector("canvas");
      if (drawingCanvas) {
        drawingCanvas.style.position = "absolute";
        drawingCanvas.style.left = "0";
        drawingCanvas.style.top = "0";
        drawingCanvas.style.display = "block";
        drawingCanvas.style.transformOrigin = "50% 50%";
      }
      // Preserve the SVGA file aspect ratio like image/GIF assets; AspectFill crops edges.
      player.setClipsToBounds?.(false);
      player.loops = loops;
      player.clearsAfterStop = !staticFrame;
      if (muteAudio) player.setVolume?.(0);
      parser.load(src, (videoItem: any) => {
        if (cancelled) return;
        player.setVideoItem(videoItem);
        // Store previews use the asset's intrinsic aspect ratio instead of forcing every preview into a square.
        if (naturalSize && host.current) {
          const size = videoItem?.videoSize ?? videoItem?.size;
          const width = Number(size?.width ?? size?.[0] ?? 0);
          const height = Number(size?.height ?? size?.[1] ?? 0);
          if (width > 0 && height > 0) {
            host.current.style.width = "100%";
            host.current.style.aspectRatio = `${width} / ${height}`;
          }
        }
        // Apply scaling after the video dimensions are known so the first frame is laid out correctly.
        player.setContentMode?.(contentMode);
        if (onFinishedRef.current && typeof player.onFinished === "function") player.onFinished(() => onFinishedRef.current?.());
        if (staticFrame && typeof player.stepToFrame === "function") {
          // Frame zero in some exports is an empty transition; frame one is the first fully rendered image.
          const rawFrames = videoItem?.frames;
          const frameCount = Array.isArray(rawFrames) ? rawFrames.length : Number(rawFrames ?? videoItem?.framesCount ?? 1);
          player.stepToFrame(frameCount > 1 ? 1 : 0);
          player.stopAnimation?.();
        } else {
          player.startAnimation();
        }
      }, (error: Error) => {
        if (!cancelled) console.error("[SVGA] Failed to parse asset", error);
      });
    }).catch((error) => {
      if (!cancelled) console.error("[SVGA] Player initialization failed", error);
    });
    return () => {
      cancelled = true;
      try { player?.stopAnimation(); } catch { /* player may not have started */ }
      try { player?.clearDynamicObjects(); } catch { /* optional cleanup */ }
      try { player?.clear(); } catch { /* optional cleanup */ }
      parser = undefined;
    };
  }, [src, loops, staticFrame, muteAudio, contentMode, naturalSize]);

  return <div ref={host} className={`overflow-visible ${className}`} aria-label="رسوم متحركة SVGA" />;
}
