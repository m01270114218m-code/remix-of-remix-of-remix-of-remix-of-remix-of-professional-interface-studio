import { useEffect, useRef, useState, type ReactNode } from "react";
import logo from "@/assets/yaman-live-logo.png";

const roomAssets = Object.entries(
  import.meta.glob("/src/assets/**/*.{webp,png,jpg,jpeg,gif,svg}", {
    eager: true,
    query: "?url",
    import: "default",
  }),
).flatMap(([path, url]) =>
  /(?:gift|frame|room|seat|vip|bubble|entry|effect|bg|background|chest|coin|diamond|mask|man|woman|couple|gate|page|family|banner|lucky|party|plaque|avatar)/i.test(path) &&
  typeof url === "string"
    ? [url]
    : [],
);

let preloadPromise: Promise<void> | null = null;

function preloadRoomAssets() {
  if (!preloadPromise) {
    preloadPromise = (async () => {
      const cache = "caches" in window ? await window.caches.open("arabic-unity-room-assets-v1") : null;
      await Promise.allSettled(
        roomAssets.map(async (url) => {
          if (cache) {
            if (await cache.match(url)) return;
            const response = await fetch(url, { cache: "force-cache" });
            if (response.ok) await cache.put(url, response.clone());
            return;
          }
          const image = new Image();
          image.src = url;
          await image.decode().catch(() => undefined);
        }),
      );
    })().catch(() => undefined);
  }
  return preloadPromise;
}

export function RoomWarmupGate({
  pathname,
  children,
}: {
  pathname: string;
  children: ReactNode;
}) {
  const [visible, setVisible] = useState(false);
  const previousPath = useRef<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (pathname === "/auth") {
      previousPath.current = pathname;
      setVisible(false);
      return;
    }

    const firstAppEntry = !started.current;
    const enteringRoom = pathname.startsWith("/room/") && previousPath.current !== pathname;
    previousPath.current = pathname;
    if (!firstAppEntry && !enteringRoom) return;

    started.current = true;
    setVisible(true);
    void preloadRoomAssets();
    const timer = window.setTimeout(() => setVisible(false), 2200);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  return (
    <>
      {children}
      {visible ? (
        <div
          role="status"
          aria-live="polite"
          aria-label="جارٍ التحميل"
          className="fixed inset-0 z-[10000] flex min-h-dvh items-center justify-center overflow-hidden bg-black"
        >
          <div className="flex flex-col items-center">
            <img
              src={logo}
              alt="Yaman Live"
              className="yaman-loading-motion h-[172px] w-[172px] animate-[yaman-logo-pulse_1640ms_ease-in-out_infinite] object-contain"
            />
            <div className="mt-4 flex items-center gap-2" aria-hidden="true">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="yaman-loading-motion size-1.5 rounded-full bg-[#ffc72c] animate-[yaman-loading-dot_860ms_ease-in-out_infinite]"
                  style={{ animationDelay: `${dot * 170}ms` }}
                />
              ))}
            </div>
          </div>
          <style>{`
            @keyframes yaman-logo-pulse {
              0%, 100% { transform: translateY(0) scale(1); }
              50% { transform: translateY(-2.5px) scale(1.04); }
            }
            @keyframes yaman-loading-dot {
              0%, 100% { opacity: .58; transform: scale(.86); }
              50% { opacity: 1; transform: scale(1.1); }
            }
            @media (prefers-reduced-motion: reduce) {
              .yaman-loading-motion {
                animation: none !important;
              }
            }
          `}</style>
        </div>
      ) : null}
    </>
  );
}


export function RoomLoadingScreen() {
  return (
    <div className="flex min-h-dvh w-full items-center justify-center overflow-hidden bg-black">
      <div className="flex flex-col items-center">
        <img src={logo} alt="الوحدة العربية" className="yaman-loading-motion h-[172px] w-[172px] animate-[yaman-logo-pulse_1640ms_ease-in-out_infinite] object-contain" />
        <div className="mt-4 flex items-center gap-2" aria-hidden="true">
          {[0, 1, 2].map((dot) => <span key={dot} className="yaman-loading-motion size-1.5 rounded-full bg-[#ffc72c] animate-[yaman-loading-dot_860ms_ease-in-out_infinite]" style={{ animationDelay: `${dot * 170}ms` }} />)}
        </div>
      </div>
      <style>{`
        @keyframes yaman-logo-pulse { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-2.5px) scale(1.04); } }
        @keyframes yaman-loading-dot { 0%, 100% { opacity: .58; transform: scale(.86); } 50% { opacity: 1; transform: scale(1.1); } }
        @media (prefers-reduced-motion: reduce) { .yaman-loading-motion { animation: none !important; } }
      `}</style>
    </div>
  );
}
