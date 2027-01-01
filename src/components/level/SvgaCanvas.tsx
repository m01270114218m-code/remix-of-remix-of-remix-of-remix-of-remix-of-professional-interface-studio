import { useEffect, useRef } from "react";

/** Plays one entrance animation (.svga) on a canvas, looping, in the browser only. */
export function SvgaCanvas({ url }: { url: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    void (async () => {
      try {
        const { Parser, Player } = await import("svga");
        const parser = new Parser();
        const video = await parser.load(new URL(url, window.location.href).href);
        if (cancelled) {
          parser.destroy();
          return;
        }
        const player = new Player(canvas);
        await player.mount(video);
        cleanup = () => {
          player.destroy();
          parser.destroy();
        };
        if (cancelled) cleanup();
        else player.start();
      } catch (error) {
        console.error("Could not play the entrance animation", error);
      }
    })();

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [url]);

  return <canvas ref={ref} id="svgaPlayers" className="svga" />;
}
