import { useEffect, useRef, useState, type ReactNode } from "react";
import background from "@/assets/bg.webp";
import crest from "@/assets/plaque.webp";
import { LoaderCircle } from "lucide-react";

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
  busy = false,
}: {
  pathname: string;
  children: ReactNode;
  busy?: boolean;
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
    const timer = window.setTimeout(() => setVisible(false), 5000);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const showLoader = visible || (busy && pathname !== "/auth");

  return (
    <>
      {children}
      {showLoader ? (
        <div
          role="status"
          aria-live="polite"
          aria-label="جارٍ تحميل التطبيق والانتظار"
          className="fixed inset-0 z-[10000] flex min-h-dvh items-center justify-center overflow-hidden bg-[#06352f] text-white"
          dir="rtl"
        >
          <img src={background} alt="" className="absolute inset-0 size-full object-cover object-center" />
          <div className="absolute inset-0 bg-[linear-gradient(145deg,rgba(2,25,24,.78),rgba(3,67,56,.78),rgba(8,25,34,.82))]" />
          <div className="relative z-10 flex w-full max-w-xs flex-col items-center px-7 text-center">
            <div className="relative mb-5 grid size-28 place-items-center rounded-[2rem] border border-[#e8ca83]/70 bg-[#0b5146]/65 p-3 shadow-[0_12px_45px_rgba(0,0,0,.35)]">
              <img src={crest} alt="" className="size-full object-contain drop-shadow-xl" />
              <span className="absolute -inset-2 rounded-[2.25rem] border border-[#e8ca83]/25" />
            </div>
            <h1 className="font-display text-3xl font-bold text-[#f5dfaa] drop-shadow-lg">الوحدة العربية</h1>
            <p className="mt-2 text-sm text-white/85">نجهّز الغرف ونحمّل الأصول على جهازك</p>
            <div className="mt-7 flex items-center gap-2 text-sm text-[#f5dfaa]">
              <LoaderCircle className="size-5 animate-spin" />
              <span>جارٍ التحميل...</span>
            </div>
            <div className="mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-white/20">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-l from-[#f5dfaa] to-[#c28b37]" />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
