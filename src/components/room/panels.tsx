import {
  ChevronLeft,
  ChevronRight,
  Check,
  ChevronUp,
  Crown,
  CircleHelp,
  Flame,
  History,
  Hexagon,
  Lock,
  LockOpen,
  Medal,
  MessageSquareText,
  Minimize2,
  Music,
  Power,
  Shirt,
  Timer,
  Volume2,
  VolumeX,
  X,
  EyeOff,
  Eye,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { toPages } from "@/lib/room";
import { supabase } from "@/integrations/supabase/client";
import { fetchRoomEmojis, type RoomEmojiAsset } from "@/lib/rooms-data";
import { cn } from "@/lib/utils";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { ProfileAvatar, UserDisplayName } from "@/components/rooms/bits";

import { EMOJI_TABS, GAMES, GIFT_TABS, GIFTS_PER_PAGE, GIFT_STRIP_TIERS, IMG, LEVELS, ME, VIP_GIFT_IDS, type Gift } from "./data";

const fmt = (n: number) => n.toLocaleString("en-US").replace(/,/g, "");

export function Sprite({
  url,
  cols,
  rows,
  index,
  className,
}: {
  url: string;
  cols: number;
  rows: number;
  index: number;
  className?: string;
}) {
  const c = index % cols;
  const r = Math.floor(index / cols);
  return (
    <span
      aria-hidden
      className={cn("block bg-no-repeat", className)}
      style={{
        backgroundImage: `url(${url})`,
        backgroundSize: `${cols * 100}% ${rows * 100}%`,
        backgroundPosition: `${cols > 1 ? (c / (cols - 1)) * 100 : 0}% ${rows > 1 ? (r / (rows - 1)) * 100 : 0}%`,
      }}
    />
  );
}

/** The app's coin, drawn once so it looks the same on every screen. */
export function Coin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("coin-3d inline-block size-4 shrink-0 align-middle", className)}>
      <defs>
        <linearGradient id="coin-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset="0.45" stopColor="#f5b921" />
          <stop offset="1" stopColor="#b86e08" />
        </linearGradient>
        <radialGradient id="coin-face" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#ffe98a" />
          <stop offset="0.6" stopColor="#f7b500" />
          <stop offset="1" stopColor="#d98a00" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="11.5" fill="url(#coin-rim)" />
      <circle cx="12" cy="12" r="8.6" fill="url(#coin-face)" stroke="#a85f00" strokeWidth="0.8" />
      <path
        d="M12 6.4l1.65 3.5 3.8.5-2.8 2.65.72 3.8L12 15l-3.37 1.85.72-3.8-2.8-2.65 3.8-.5z"
        fill="#fff6c7"
        stroke="#b06a00"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      <path d="M5 8.2a8 8 0 0 1 6-4.6" fill="none" stroke="#ffffff" strokeOpacity="0.75" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function Sheet({
  label,
  onClose,
  children,
  className,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end">
      <button type="button" aria-label="إغلاق" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div
        role="dialog"
        aria-label={label}
        className={cn("no-scrollbar relative max-h-[80%] animate-sheet-up overflow-y-auto rounded-t-3xl bg-panel", className)}
      >
        {children}
      </div>
    </div>
  );
}

/* ---------- Emoji ---------- */
export function EmojiPanel({ onClose, onPick }: { onClose: () => void; onPick: (e: RoomEmojiAsset) => void }) {
  const [items, setItems] = useState<RoomEmojiAsset[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    void fetchRoomEmojis().then((rows) => {
      if (active) setItems(rows);
    }).catch((error) => console.warn("Room emoji assets unavailable", error))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const pageSize = 9;
  const pages = Array.from({ length: Math.ceil(items.length / pageSize) }, (_, page) => items.slice(page * pageSize, (page + 1) * pageSize));
  return (
    <Sheet label="الإيموجي" onClose={onClose} className="px-4 pb-6 pt-6">
      <h2 className="mb-4 text-base font-bold">إيموجي الغرفة</h2>
      {loading ? (
        <p className="py-8 text-center text-sm text-foreground/60">جارٍ تحميل الإيموجي…</p>
      ) : items.length ? (
        <div className="no-scrollbar mt-2 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain" dir="ltr">
          {pages.map((page, pageIndex) => (
            <div key={pageIndex} className="grid w-full shrink-0 snap-start grid-cols-3 gap-2 px-0.5" dir="rtl">
              {page.map((item) => (
                <button key={item.id} type="button" aria-label={`إرسال ${item.name}`}
                  onClick={() => onPick(item)} className="mx-auto grid aspect-square w-full max-w-[4.25rem] place-items-center rounded-lg bg-panel-soft p-1 transition-transform active:scale-90">
                  <img src={item.url} alt={item.name} loading="lazy" className="size-full max-h-14 max-w-14 object-contain" />
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <p className="py-8 text-center text-sm text-foreground/60">لا توجد إيموجي منشورة في مكتبة الإدارة</p>
      )}
    </Sheet>
  );
}

/* ---------- Games ---------- */
function GameTileImage({ src, name, index }: { src?: string | null; name: string; index: number }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return <img src={src} alt={name} loading="lazy" onError={() => setFailed(true)} className="size-16 rounded-xl object-cover ring-2 ring-gold" />;
  }
  return <Sprite url={IMG.games} cols={4} rows={4} index={index} className="size-16 rounded-xl ring-2 ring-gold" />;
}

export function GamesPanel({ onClose, onPick, title = "الألعاب المصغرة", backgroundUrl, rouletteImageUrl, farmImageUrl }: { onClose: () => void; onPick: (name: string) => void; title?: string; backgroundUrl?: string | null; rouletteImageUrl?: string | null; farmImageUrl?: string | null }) {
  return (
    <Sheet label={title} onClose={onClose} className="relative overflow-hidden px-4 pb-8 pt-5">
      {backgroundUrl && <img src={backgroundUrl} alt="" className="pointer-events-none absolute inset-0 size-full object-cover opacity-35" />}<div className="relative z-10"><h2 className="text-xl font-bold">{title}</h2>
      <div className="mt-5 grid grid-cols-4 gap-x-2 gap-y-5" dir="ltr">
        {GAMES.map((g, i) => {
          const imageUrl = i === 0 ? rouletteImageUrl : farmImageUrl;
          return (
            <button key={g} type="button" onClick={() => onPick(g)} className="flex flex-col items-center gap-2">
              <GameTileImage src={imageUrl} name={g} index={i} />
              <span className="max-w-full truncate text-sm text-foreground/90">{g}</span>
            </button>
          );
        })}
      </div>
      </div>
    </Sheet>
  );
}

/* ---------- Gifts ---------- */
const QUANTITIES = [1, 10, 99, 520, 1314];

function StaticGiftImage({ src, className }: { src: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false;
    const drawLastFrame = async () => {
      const node = canvas.current;
      const context = node?.getContext("2d");
      if (!node || !context) return;
      try {
        const Decoder = (window as any).ImageDecoder;
        if (Decoder) {
          const response = await fetch(src, { mode: "cors" });
          if (!response.ok) throw new Error("تعذر تحميل GIF");
          const blob = await response.blob();
          const decoder = new Decoder({ data: blob.stream(), type: blob.type || "image/gif" });
          await decoder.tracks.ready;
          const count = decoder.tracks.selectedTrack?.frameCount ?? 1;
          const frame = await decoder.decode({ frameIndex: Math.max(0, count - 1) });
          if (!cancelled) {
            node.width = frame.image.displayWidth;
            node.height = frame.image.displayHeight;
            context.drawImage(frame.image, 0, 0);
          }
          frame.image.close?.();
          decoder.close?.();
          return;
        }
      } catch { /* Older browsers fall back to a silent still snapshot. */ }
      if (cancelled) return;
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => {
        if (cancelled) return;
        node.width = image.naturalWidth;
        node.height = image.naturalHeight;
        context.drawImage(image, 0, 0);
      };
      image.src = src;
    };
    void drawLastFrame();
    return () => { cancelled = true; };
  }, [src]);
  return <canvas ref={canvas} className={cn("object-contain", className)} aria-label="آخر إطار ثابت للهدية" />;
}

export function GiftVisual({ gift, className, staticPreview = false, playAudio = false, onFinished }: { gift: Gift; className?: string; staticPreview?: boolean; playAudio?: boolean; onFinished?: () => void }) {
  if (gift.imageUrl && gift.mediaType?.startsWith("video/")) return <video src={gift.imageUrl} autoPlay={!staticPreview} loop={false} muted={!playAudio || staticPreview} playsInline preload="auto" onEnded={(e) => { e.currentTarget.pause(); onFinished?.(); }} onError={onFinished} onLoadedMetadata={staticPreview ? (e) => { const video = e.currentTarget; if (Number.isFinite(video.duration) && video.duration > 0) { video.currentTime = Math.max(0, video.duration - 0.05); video.pause(); } } : undefined} className={cn("object-contain", className)} />;
  if (gift.imageUrl && gift.mediaType === "image/gif" && staticPreview) return <StaticGiftImage src={gift.imageUrl} className={className} />;
  if (gift.imageUrl && gift.mediaType?.startsWith("image/")) return <img src={gift.imageUrl} alt="" loading="lazy" className={cn("object-contain", className)} />;
  if (gift.mediaType?.startsWith("audio/")) return <><Sprite url={IMG.gifts} cols={4} rows={4} index={gift.sprite ?? 0} className={cn(className)} />{playAudio && gift.imageUrl ? <audio src={gift.imageUrl} autoPlay onEnded={onFinished} onError={onFinished} /> : null}</>;
  if (gift.imageUrl && gift.mediaType?.includes("svga")) return <SvgaAssetPlayer src={gift.imageUrl} className={cn("size-full", className)} loops={1} staticFrame={staticPreview} muteAudio={!playAudio || staticPreview} onFinished={onFinished} />;
  if (gift.emoji) return <span className={cn("flex items-center justify-center text-5xl", className)}>{gift.emoji}</span>;
  return <Sprite url={IMG.gifts} cols={4} rows={4} index={gift.sprite ?? 0} className={cn(className)} />;
}

export type Recipient = { no: number; name: string; img: string };

export function GiftsPanel({
  onClose,
  coins,
  recipients,
  initial,
  onSend,
  catalogGifts = [],
}: {
  onClose: () => void;
  coins: number;
  recipients: Recipient[];
  initial: number[];
  onSend: (gift: Gift, qty: number, targets: number[]) => void;
  catalogGifts?: Gift[];
}) {
  const [tab, setTab] = useState(0);
  const [page, setPage] = useState(0);
  const pagesRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [picked, setPicked] = useState<number[]>(initial);
  const tabs = GIFT_TABS.map((section) => {
    if (section.id === "all") return { ...section, gifts: catalogGifts };
    if (section.id === "lucky") return { ...section, gifts: catalogGifts.filter((gift) => gift.catalogType === "lucky") };
    if (section.id === "vip") return { ...section, gifts: catalogGifts.filter((gift) => gift.bannerStyle === "luxury" && gift.catalogType !== "lucky") };
    if (section.id === "normal") return { ...section, gifts: catalogGifts.filter((gift) => gift.catalogType === "static" && gift.bannerStyle !== "luxury") };
    if (section.id === "gifts") return { ...section, gifts: catalogGifts.filter((gift) => gift.catalogType !== "lucky" && gift.bannerStyle !== "luxury" && gift.catalogType !== "static") };
    return { ...section, gifts: [] };
  });
  const current = tabs[tab] ?? tabs[0];
  const pages = toPages(current?.gifts ?? [], GIFTS_PER_PAGE);
  const goToPage = (i: number) => pagesRef.current?.children[i]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  const gift = current?.gifts.find((g) => g.id === selected) ?? null;
  const targets = recipients.filter((r) => picked.includes(r.no)).map((r) => r.no);
  const all = recipients.length > 0 && targets.length === recipients.length;
  const total = gift ? gift.price * qty * targets.length : 0;
  const toggle = (no: number) => setPicked((p) => (p.includes(no) ? p.filter((x) => x !== no) : [...p, no]));
  return (
    <Sheet label="الهدايا" onClose={onClose} className="reference-box gift-box-glass flex h-[min(430px,78dvh)] max-h-[78dvh] flex-col overflow-hidden">
      <div className="gift-box-handle reference-handle" aria-hidden="true" />
      <div className="reference-recipients flex shrink-0 items-center gap-2 px-3 pb-1.5 pt-3">
        <span className="shrink-0 text-[11px] font-bold text-foreground/75">إرسال:</span>
        {recipients.length === 0 ? (
          <span className="flex-1 text-[11px] text-muted-foreground">لا يوجد أحد على الميك</span>
        ) : (
          <div role="group" aria-label="المستلمون" className="recipient-slots no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
            <button
              type="button"
              aria-pressed={all}
              onClick={() => setPicked(all ? [] : recipients.map((r) => r.no))}
              className={cn(
                "h-7 shrink-0 rounded-full px-2.5 text-[11px] font-bold",
                all ? "gold-button" : "bg-foreground/10 text-foreground/75",
              )}
            >
              الكل
            </button>
            {recipients.map((r) => {
              const on = picked.includes(r.no);
              return (
                <button
                  key={r.no}
                  type="button"
                  aria-label={`إرسال إلى ${r.name}`}
                  aria-pressed={on}
                  onClick={() => toggle(r.no)}
                  className={cn("relative shrink-0 rounded-full p-[2px] transition-opacity", on ? "gold-ring" : "bg-foreground/15 opacity-55")}
                >
                  <img src={r.img} alt="" className="size-7 rounded-full object-cover" />
                  <span
                    dir="ltr"
                    className={cn(
                      "absolute -bottom-0.5 -end-0.5 flex size-3 items-center justify-center rounded-full text-[7px] font-black leading-none",
                      on ? "bg-coin text-coin-foreground" : "bg-panel text-foreground/70",
                    )}
                  >
                    {r.no}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div role="tablist" aria-label="أقسام الهدايا" className="reference-tabs no-scrollbar flex shrink-0 items-center gap-2 overflow-x-auto border-b border-foreground/10 px-3 pb-2 pt-1">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={i === tab}
            onClick={() => {
              setTab(i);
              setPage(0);
              setSelected(null);
            }}
            className={cn(
              "reference-tab flex h-6 shrink-0 items-center gap-1 rounded-full px-3 text-[11px]",
              i === tab ? "gold-button font-bold" : "bg-foreground/8 text-foreground/70",
            )}
          >
            {t.id === "vip" && <Crown className="size-3" aria-hidden />}
            {t.label}
          </button>
        ))}
      </div>
      <div
        key={current?.id}
        ref={pagesRef}
        onScroll={(e) => setPage(Math.round(Math.abs(e.currentTarget.scrollLeft) / e.currentTarget.clientWidth))}
        className="reference-gifts no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {pages.map((items, pi) => (
          <div
            key={pi}
            role="group"
            aria-label={`صفحة الهدايا ${pi + 1}`}
            className="gift-page grid w-full shrink-0 snap-start grid-cols-4 content-start gap-1.5 px-2 pb-1.5 pt-2"
          >
        {items.map((g) => {
          const active = g.id === selected;
          const vip = VIP_GIFT_IDS.has(g.id) || current?.id === "vip" || g.bannerStyle === "luxury";
          return (
            <button
              key={g.id}
              type="button"
              aria-label={g.name}
              aria-pressed={active}
              onClick={() => setSelected(g.id)}
              className={cn(
                "reference-gift relative flex min-w-0 flex-col items-center rounded-lg px-1 pb-0.5 pt-0.5",
                active ? "gift-tile-active" : vip ? "gift-tile-vip" : "gift-tile",
              )}
            >
              {vip ? (
                <Crown className="absolute end-1 top-1 z-10 size-3 fill-gold text-gold" aria-hidden />
              ) : (
                g.hot && <span className="absolute end-0 top-0 z-10 rounded-es-md rounded-se-lg bg-destructive px-1 text-[8px] font-bold leading-[13px]">حدث</span>
              )}
              <GiftVisual gift={g} staticPreview className="size-12 text-2xl" />
              <UserDisplayName name={g.name} className="gift-name w-full text-[9px] leading-3" />
              <span className="gift-price flex items-center gap-0.5 text-[10px] font-bold leading-[14px] text-coin">
                {fmt(g.price)} <Coin className="size-3" />
              </span>
            </button>
          );
        })}
          </div>
        ))}
      </div>
      {pages.length > 1 && (
        <div className="gift-dots flex items-center justify-center gap-1.5 pb-2">
          {pages.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`الصفحة ${i + 1}`}
              aria-current={i === page}
              onClick={() => goToPage(i)}
              className={cn("h-1.5 rounded-full transition-all", i === page ? "w-4 bg-coin" : "w-1.5 bg-foreground/30")}
            />
          ))}
        </div>
      )}
      <div className="reference-footer flex shrink-0 items-center gap-2 border-t border-gold/30 bg-panel/55 px-3 pb-[calc(env(safe-area-inset-bottom)+8px)] pt-2 backdrop-blur-xl">
        <div className="reference-balance flex shrink-0 flex-col items-center gap-0.5 rounded-xl bg-panel/65 px-2 py-1 ring-1 ring-gold/35">
          <Coin className="size-5" />
          <strong className="text-[11px] font-bold tabular-nums text-coin" aria-label="رصيد المحفظة">{fmt(coins)}</strong>
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
        <div role="radiogroup" aria-label="الكمية" className="reference-quantities flex items-center gap-0.5 rounded-full bg-foreground/8 p-0.5">
          {QUANTITIES.map((q) => (
            <button
              key={q}
              type="button"
              role="radio"
              aria-checked={q === qty}
              onClick={() => setQty(q)}
              className={cn(
                "h-6 w-9 rounded-full text-[11px] font-bold",
                q === qty ? "bg-coin text-coin-foreground shadow" : "text-foreground/70",
              )}
              dir="ltr"
            >
              ×{q}
            </button>
          ))}
        </div>
        <p className="max-w-full truncate text-center text-[10px] text-foreground/70">
          {gift && targets.length > 0 ? (
            <>
              الإجمالي <span className="inline-flex items-center gap-0.5 font-bold text-coin" aria-label="إجمالي التكلفة">{fmt(total)} <Coin className="size-3" /></span>
            </>
          ) : targets.length === 0 ? (
            "اختر مستلمًا"
          ) : (
            "اختر هدية"
          )}
        </p>
        <span className="sr-only">إجمالي الهدية حسب عدد المستلمين</span>
        </div>
        <button
          type="button"
          disabled={!gift || targets.length === 0}
          onClick={() => gift && onSend(gift, qty, targets)}
          className="reference-send gold-button h-9 shrink-0 rounded-full px-4 text-[12px] font-black shadow-lg disabled:opacity-45"
        >
          إهداء
        </button>
      </div>
    </Sheet>
  );
}

/**
 * A Supabase gift is shown over the room at its natural aspect ratio until its own media ends.
 */
export function GiftFlight({ gift, targets, fast, qty = 1, onFinished }: { gift: Gift; targets: number[]; fast: boolean; qty?: number; onFinished?: () => void }) {
  const mime = gift.mediaType?.toLowerCase() ?? "";
  const animatedGift = mime.includes("svga") || mime.startsWith("video/") || mime.startsWith("audio/");
  const [phase, setPhase] = useState<"show" | "spray">(animatedGift ? "show" : "spray");
  const [destinations, setDestinations] = useState<{ seat: number; dx: number; dy: number }[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef<"show" | "spray">("show");
  const finished = useRef(false);
  const finishRef = useRef(onFinished);
  useEffect(() => { finishRef.current = onFinished; }, [onFinished]);

  const beginSpray = () => {
    if (phaseRef.current !== "show" || finished.current) return;
    phaseRef.current = "spray";
    const bounds = containerRef.current?.getBoundingClientRect();
    if (bounds) {
      const centerX = bounds.left + bounds.width / 2;
      const centerY = bounds.top + bounds.height / 2;
      const next = targets.map((seat, index) => {
        const node = document.querySelector<HTMLElement>(`[data-seat-avatar="${seat}"]`);
        if (node) {
          const rect = node.getBoundingClientRect();
          return { seat, dx: rect.left + rect.width / 2 - centerX, dy: rect.top + rect.height / 2 - centerY };
        }
        // Keep one distinct destination per selected receiver if a seat is temporarily unmounted.
        return { seat, dx: (index - (targets.length - 1) / 2) * 64, dy: 150 };
      });
      setDestinations(next);
    }
    setPhase("spray");
  };

  useEffect(() => {
    if (!animatedGift) { beginSpray(); return; }
    const declared = gift.durationMs && gift.durationMs > 0 ? gift.durationMs : 0;
    const fallback = fast ? 900 : 3200;
    const timer = window.setTimeout(beginSpray, fast ? fallback : declared ? Math.min(Math.max(declared, 900), 4200) : fallback);
    return () => window.clearTimeout(timer);
  }, [gift.id, gift.durationMs, gift.mediaType, fast, targets, animatedGift]);

  useEffect(() => {
    if (phase !== "spray") return;
    const timer = window.setTimeout(() => {
      if (finished.current) return;
      finished.current = true;
      finishRef.current?.();
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const sprayTargets = destinations.length ? destinations : [{ seat: -1, dx: 0, dy: 150 }];
  return (
    <div ref={containerRef} data-fast={fast} data-quantity={qty} className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
      {phase === "show" ? (
        <>
          <div className="absolute inset-0 grid place-items-center bg-black/10">
            <div className="gift-glow h-[72%] w-[84%] max-w-[390px]">
              <GiftVisual gift={gift} playAudio className="size-full object-contain" onFinished={beginSpray} />
            </div>
          </div>
          <button
            type="button"
            aria-label="تخطي عرض الهدية والانتقال إلى رشها على المستلمين"
            onClick={beginSpray}
            className="pointer-events-auto absolute end-3 top-3 z-[60] rounded-full border border-white/35 bg-black/70 px-4 py-2 text-sm font-bold text-white shadow-lg backdrop-blur"
            style={{ paddingTop: "max(8px, env(safe-area-inset-top))" }}
          >
            تخطي ×
          </button>
        </>
      ) : (
        <div className="absolute inset-0">
          {sprayTargets.map((target) => (
            <span
              key={target.seat}
              className="animate-gift-spray gift-glow absolute left-1/2 top-1/2 block size-11 -ms-[22px] -mt-[22px]"
              style={{
                "--dx": `${target.dx}px`,
                "--dy": `${target.dy}px`,
                animationDelay: "0ms",
              } as CSSProperties}
            >
              <GiftVisual gift={gift} staticPreview className="size-full object-contain" />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** The strip that announces a gift: who sent it, who received it, the gift and how many so far. */
export function GiftBanner({ gift, to, total, stripUrl, stripMime = "", barWidth = 300, barHeight = 56, barSpeed = 1, barPosition = "center", barStartNumber = 1, barFields = ["gift_image", "sender", "gift_count"], senderAvatar = IMG.avatar, luckyPercent = gift.luckyPercent ?? 0, coinRain = true }: { gift: Gift; to: Recipient[]; total: number; stripUrl?: string; stripMime?: string; barWidth?: number; barHeight?: number; barSpeed?: number; barPosition?: string; barStartNumber?: number; barFields?: string[]; senderAvatar?: string; luckyPercent?: number; coinRain?: boolean }) {
  const first = to[0];
  if (!first) return null;
  const toLabel = to.length === 1 ? first.name : `${to.length} أشخاص`;
  const tier = GIFT_STRIP_TIERS.filter((threshold) => total >= threshold).length;
  return (
    <div
      role="status"
      aria-label={`${ME.name} أرسل ${gift.name} ×${total} إلى ${toLabel}`}
      className="pointer-events-none absolute start-2 z-30 flex animate-banner-in items-center"
      style={{
        top: barPosition === "top" ? "8%" : barPosition === "bottom" ? "72%" : "47%",
        width: `min(${Math.max(120, Math.min(420, barWidth))}px, calc(100vw - 1rem))`,
        animationDuration: `${Math.max(0.25, 0.7 / Math.max(0.25, barSpeed))}s`,
      }}
    >
      <div key={tier} data-tier={tier} style={{ height: `${Math.max(36, Math.min(260, barHeight))}px` }} className="relative flex w-full min-w-0 items-center gap-1.5 overflow-hidden rounded-2xl py-1 pe-3 ps-1">
        {stripUrl ? (stripMime.toLowerCase().includes("svga")
          ? <SvgaAssetPlayer src={stripUrl} className="pointer-events-none absolute inset-0 size-full" loops={0} muteAudio contentMode="AspectFit" />
          : stripMime.toLowerCase().startsWith("video/")
            ? <video src={stripUrl} autoPlay muted loop playsInline preload="metadata" className="pointer-events-none absolute inset-0 size-full object-fill" />
            : <img src={stripUrl} alt="" className="pointer-events-none absolute inset-0 size-full object-fill" />) : null}
        {gift.catalogType === "lucky" && coinRain ? <span className="lucky-strip-coins pointer-events-none absolute inset-0 z-[5] overflow-hidden" aria-hidden="true">{Array.from({ length: 14 }, (_, index) => <span key={index} style={{ left: `${(index * 31 + 5) % 98}%`, animationDelay: `${(index % 7) * 0.16}s`, animationDuration: `${1.1 + (index % 4) * 0.24}s` }}>🪙</span>)}</span> : null}
        {gift.catalogType === "lucky" && Number.isFinite(luckyPercent) && luckyPercent > 0 ? <span className="lucky-strip-percent absolute end-2 top-1 z-20 rounded-full px-2 py-0.5 text-[10px] font-black" dir="ltr">{luckyPercent}% حظ</span> : null}
        {barFields.includes("sender") ? <span className="gold-ring relative z-10 shrink-0 rounded-full p-[1.5px]">
          <img src={senderAvatar} alt="" className="size-8 rounded-full object-cover" />
        </span> : null}
        {barFields.includes("sender") ? <span className="relative z-10 min-w-0 max-w-[92px] rounded-md bg-black/35 px-1 leading-tight">
          <UserDisplayName name={ME.name} className="text-[11px] leading-[14px]" />
          <span className="gift-banner-sub block truncate text-[10px] leading-[13px]">أرسل إلى {toLabel}</span>
        </span> : null}
        {barFields.includes("sender") ? <span className="relative z-10 flex shrink-0 -space-x-2.5 rtl:space-x-reverse">
          {to.slice(0, 3).map((r) => (
            <span key={r.no} className="gold-ring rounded-full p-[1.5px]">
              <img src={r.img} alt="" className="size-7 rounded-full object-cover" />
            </span>
          ))}
          {to.length > 3 && (
            <span className="flex size-[31px] items-center justify-center rounded-full bg-panel text-[10px] font-bold ring-1 ring-gold" dir="ltr">
              +{to.length - 3}
            </span>
          )}
        </span> : null}
        {barFields.includes("gift_image") ? <GiftVisual gift={gift} className="gift-glow size-12 shrink-0 text-4xl" /> : null}
        {barFields.includes("gift_count") ? <span key={total} dir="ltr" className={cn("combo-number ms-1 shrink-0 animate-combo-pop font-black italic leading-none", tier >= 2 ? "text-4xl" : "text-3xl", tier === 3 && "combo-number-fire")}>×{Math.max(0, Math.floor(barStartNumber) - 1 + total)}</span> : null}
      </div>
    </div>
  );
}

/** Shown after a gift is sent: each tap sends the same gift again while the ring counts down. */
export function ComboButton({
  gift,
  count,
  seconds,
  onSend,
}: {
  gift: Gift;
  count: number;
  seconds: number;
  onSend: () => void;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[68px] z-30 flex flex-col items-center gap-1">
      <span key={count} dir="ltr" aria-label={`${gift.name} ×${count}`} className="combo-number animate-combo-pop text-4xl font-black italic leading-none">
        ×{count}
      </span>
      <button
        type="button"
        aria-label={`ارسال مجددا ×${count + 1}`}
        onClick={onSend}
        className="combo-button pointer-events-auto relative flex size-[72px] items-center justify-center rounded-full active:scale-95"
      >
        <svg viewBox="0 0 72 72" aria-hidden className="absolute inset-0 -rotate-90">
          <circle cx="36" cy="36" r="33" fill="none" strokeWidth="4" className="stroke-panel/50" />
          <circle
            key={count}
            cx="36"
            cy="36"
            r="33"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            className="animate-combo-ring stroke-foreground"
            style={{ animationDuration: `${seconds}s` }}
          />
        </svg>
        <span className="relative flex flex-col items-center leading-none">
          <span className="text-[15px] font-black">ارسال</span>
          <span className="mt-0.5 text-xs font-bold" dir="ltr">×{count + 1}</span>
        </span>
      </button>
    </div>
  );
}

/* ---------- Tools ---------- */
export type ToolAction =
  | "mode" | "music" | "background" | "public"
  | "chat" | "settings" | "log" | "mute" | "frameSettings" | "effects";

function ToolButton({
  label,
  onClick,
  children,
  badge,
  sub,
  active,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  badge?: string;
  sub?: string;
  active?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className="flex flex-col items-center gap-2">
      <span
        className={cn(
          "relative flex size-12 items-center justify-center rounded-full bg-panel-soft text-foreground",
          active && "bg-primary",
        )}
      >
        {children}
        {badge && (
          <span
            className={cn(
              "absolute -top-2 start-1/2 rounded-md px-1.5 text-[10px] font-bold",
              badge === "NEW" ? "bg-destructive" : "bg-muted text-foreground/80",
            )}
          >
            {badge}
          </span>
        )}
      </span>
      <span className="text-center text-xs leading-tight text-muted-foreground">{label}</span>
      {sub && <span className="-mt-1 text-[11px] text-primary">{sub}</span>}
    </button>
  );
}

export function ToolsPanel({
  onClose,
  onAction,
  isPrivate,
  muted,
  effects,
  isRoomOwner,
  canManageRoom,
}: {
  onClose: () => void;
  onAction: (a: ToolAction) => void;
  isPrivate: boolean;
  isRoomOwner: boolean;
  canManageRoom: boolean;
  muted: boolean;
  effects: boolean;
}) {
  const fun: { a: ToolAction; label: string; i: number }[] = canManageRoom
    ? [{ a: "mode", label: "نمط الغرفة", i: 0 }]
    : [];
  return (
    <Sheet label="أدوات الغرفة" onClose={onClose} className="px-4 pb-8 pt-5">
      {fun.length > 0 && (
        <>
          <h2 className="text-xl font-bold">إدارة الغرفة</h2>
          <div className="mt-4 grid grid-cols-5 gap-y-4">
            {fun.map((f) => (
              <button key={f.a} type="button" onClick={() => onAction(f.a)} className="flex flex-col items-center gap-2">
                <Sprite url={IMG.fun} cols={2} rows={2} index={f.i} className="size-14 mix-blend-lighten" />
                <span className="text-xs text-muted-foreground">{f.label}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <h2 className="mt-6 text-xl font-bold">الأدوات الأساسية</h2>
      <div className="mt-5 grid grid-cols-5 gap-y-6">
        <ToolButton label="موسيقى" onClick={() => onAction("music")}><Music className="size-6" /></ToolButton>
        {isRoomOwner && <ToolButton label="خلفية الغرفة" onClick={() => onAction("background")}><Shirt className="size-6" /></ToolButton>}
        {isRoomOwner && <ToolButton label={isPrivate ? "غرفة خاصة" : "غرفة عامة"} active={isPrivate} onClick={() => onAction("public")}>
          {isPrivate ? <Lock className="size-6" /> : <LockOpen className="size-6" />}
        </ToolButton>}
        {isRoomOwner && <ToolButton label="إعداد الدردشة" onClick={() => onAction("chat")}><MessageSquareText className="size-6" /></ToolButton>}
        {canManageRoom && <ToolButton label="اعدادات" onClick={() => onAction("settings")}><Hexagon className="size-6" /></ToolButton>}
        {canManageRoom && <ToolButton label="سجل تشغيلات الغرفه" onClick={() => onAction("log")}><History className="size-6" /></ToolButton>}
      </div>
      <h2 className="mt-6 text-xl font-bold">اعدادات</h2>
      <div className="mt-5 grid grid-cols-5 gap-y-6">
        <ToolButton label="كتم" active={muted} onClick={() => onAction("mute")}>
          {muted ? <VolumeX className="size-6" /> : <Volume2 className="size-6" />}
        </ToolButton>
        <ToolButton label="إعدادات الإطار" onClick={() => onAction("frameSettings")}><Timer className="size-6" /></ToolButton>
        <ToolButton label={effects ? "اخفاء التأثير" : "اظهار التأثير"} active={!effects} onClick={() => onAction("effects")}>
          {effects ? <EyeOff className="size-6" /> : <Eye className="size-6" />}
        </ToolButton>
      </div>
    </Sheet>
  );
}

/* ---------- Room level ---------- */
function Reward({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="level-card flex flex-col items-center gap-1 rounded-lg px-1 py-2">
      <span className="flex size-8 items-center justify-center">{children}</span>
      <span className="text-[11px] font-bold leading-none" dir="ltr">{value}</span>
      <span className="text-[9px] leading-none text-foreground/65">{label}</span>
    </div>
  );
}

export function LevelPanel({
  onClose,
  hearts,
  level,
  onGifts,
  onHelp,
}: {
  onClose: () => void;
  hearts: number;
  /** How many levels the room has already reached. */
  level: number;
  onGifts: () => void;
  onHelp: () => void;
}) {
  const [lv, setLv] = useState(Math.min(level, LEVELS.length - 1));
  const d = LEVELS[lv];
  if (!d) return null;
  const done = lv < level;
  const next = lv === level;
  const pct = Math.min(100, Math.floor((hearts / d.need) * 100));
  return (
    <Sheet label="مستوى الغرفة" onClose={onClose} className="level-surface max-h-[88%] border-t-2 border-gold pb-5">
      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <button type="button" aria-label="إغلاق مستوى الغرفة" onClick={onClose}><X className="size-5" /></button>
        <h2 className="text-sm font-bold">
          مستوى الغرفة <span className="text-gold" dir="ltr">LV.{level}</span>
        </h2>
        <button type="button" aria-label="شرح المستويات" onClick={onHelp}><CircleHelp className="size-5" /></button>
      </div>

      <div role="tablist" aria-label="المستويات" className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 py-2" dir="ltr">
        {LEVELS.map((l, i) => (
          <button
            key={l.need}
            type="button"
            role="tab"
            aria-selected={i === lv}
            aria-label={`المستوى ${i + 1}`}
            onClick={() => setLv(i)}
            className={cn(
              "flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold",
              i === lv ? "gold-button" : i < level ? "bg-gold/25 text-gold" : "bg-panel/50 text-foreground/60",
            )}
          >
            {i < level ? <Check className="size-3" aria-hidden /> : i > level && <Lock className="size-3" aria-hidden />}
            LV.{i + 1}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-center gap-2 px-3">
        <button type="button" aria-label="المستوى التالي" disabled={lv >= LEVELS.length - 1} onClick={() => setLv(lv + 1)} className="disabled:opacity-30">
          <ChevronRight className="size-6" />
        </button>
        <div className="flex flex-col items-center">
          <img src={d.img} alt="" className="h-24 w-32 object-contain" style={{ filter: d.hue ? `hue-rotate(${d.hue}deg)` : undefined }} />
          <span className="lv-badge -mt-4 flex h-7 w-24 items-center justify-center">
            <span className="lv-badge-inner flex size-[calc(100%-4px)] items-center justify-center bg-panel text-base font-black italic text-gold" dir="ltr">
              LV.{lv + 1}
            </span>
          </span>
        </div>
        <button type="button" aria-label="المستوى السابق" disabled={lv <= 0} onClick={() => setLv(lv - 1)} className="disabled:opacity-30">
          <ChevronLeft className="size-6" />
        </button>
      </div>

      <section className="mx-3 mt-3 rounded-xl border border-gold/35 bg-panel/45 p-3">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1 font-bold"><Flame className="size-3.5 text-gold" aria-hidden /> مهمة الترقية</span>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[10px] font-bold",
              done ? "bg-mint/20 text-mint" : next ? "bg-gold/20 text-gold" : "bg-panel text-foreground/60",
            )}
          >
            {done ? "مكتمل" : next ? "قيد التقدم" : "مقفل"}
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-panel">
          <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1.5 flex items-center justify-between text-[11px] text-foreground/75">
          <span>هدايا الغرفة المطلوبة</span>
          <span className="flex items-center gap-1" dir="ltr">
            <Coin className="size-3" /> {fmt(Math.min(hearts, d.need))} / {fmt(d.need)}
          </span>
        </p>
        {!done && (
          <p className="mt-1 text-[10px] text-foreground/60">
            باقي <span className="font-bold text-coin" dir="ltr">{fmt(Math.max(0, d.need - hearts))}</span> للوصول إلى هذا المستوى
          </p>
        )}
      </section>

      <section className="mx-3 mt-2.5 rounded-xl border border-gold/35 bg-panel/45 p-3">
        <h3 className="text-center text-xs font-bold text-gold">◆ مكافأة مالك الغرفة ◆</h3>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          <Reward label="عملات" value={fmt(d.owner)}><Coin className="size-7" /></Reward>
          <Reward label="إطار الصورة" value="7 يوم">
            <span className="flex size-7 items-center justify-center rounded-full border-2 border-gold text-[8px] font-bold text-gold" dir="ltr">LV.{lv + 1}</span>
          </Reward>
          <Reward label="شارة الغرفة" value="7 يوم"><Medal className="size-7 text-gold" aria-hidden /></Reward>
          <Reward label="إطار الغرفة" value="7 يوم"><span className="size-7 rounded-sm border-2 border-gold" /></Reward>
        </div>
        <h3 className="mt-3 text-center text-xs font-bold text-gold">◆ مكافأة أعضاء الغرفة ◆</h3>
        <div className="mt-2 flex items-center justify-center gap-3">
          <Reward label="لكل عضو" value={fmt(d.member)}><Coin className="size-7" /></Reward>
          <span className="text-xl font-black text-gold" dir="ltr">×{d.mult}</span>
          <span className="text-[11px] text-foreground/70">
            المجموع <span className="font-bold text-coin" dir="ltr">{fmt(d.member * d.mult)}</span>
          </span>
        </div>
      </section>

      <button type="button" onClick={onGifts} className="gold-button mx-auto mt-3 block h-9 rounded-full px-10 text-sm font-bold">
        إرسال الهدايا
      </button>
    </Sheet>
  );
}

/* ---------- Profile ---------- */
/* ---------- Seat menu ---------- */
export function SeatMenu({
  locked,
  canManageSeats,
  onClose,
  onInvite,
  onLock,
  onMove,
}: {
  locked: boolean;
  canManageSeats: boolean;
  onClose: () => void;
  onInvite: () => void;
  onLock: () => void;
  onMove: () => void;
}) {
  const items = [
    ...(canManageSeats ? [{ label: "الدعوة على الميك", fn: onInvite }, { label: locked ? "فتح المقعد" : "اغلاق المقعد", fn: onLock }] : []),
    { label: "انتقل إلى هذا الموقع", fn: onMove },
  ];
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-panel/70">
      <button type="button" aria-label="إغلاق" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div role="dialog" aria-label="خيارات المقعد" className="relative w-[72%] animate-pop-in divide-y divide-sheet-line overflow-hidden rounded bg-sheet text-sheet-foreground">
        {items.map((it) => (
          <button key={it.label} type="button" onClick={it.fn} className="block w-full py-3.5 text-center text-lg">
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Parties drawer ---------- */
export function PartiesDrawer({
  onClose,
  onExit,
  onMinimize,
}: {
  onClose: () => void;
  onExit: () => void;
  onMinimize: () => void;
}) {
  return (
    <div className="absolute inset-0 z-40 bg-panel/60" dir="ltr">
      <button type="button" aria-label="إغلاق" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div role="dialog" aria-label="الخروج من الغرفة" className="relative flex h-full w-1/2 animate-drawer-in flex-col bg-card px-4 pb-6 pt-12 text-center" dir="rtl">
        <div className="flex justify-around">
          <button type="button" aria-label="تصغير الغرفة" onClick={onMinimize} className="flex size-12 items-center justify-center rounded-full bg-primary">
            <Minimize2 className="size-6" />
          </button>
          <button type="button" aria-label="الخروج من الغرفة" onClick={onExit} className="flex size-12 items-center justify-center rounded-full bg-primary">
            <Power className="size-6" />
          </button>
        </div>
        <h2 className="mt-6 text-base font-bold text-foreground">الخروج من الغرفة</h2>
        <p className="mt-2 text-xs leading-6 text-muted-foreground">يمكنك تصغير نافذة الغرفة أو الخروج والعودة إلى التطبيق.</p>
        <button type="button" onClick={onExit} className="mt-auto rounded-full bg-primary py-3 text-sm font-bold text-primary-foreground">خروج من الغرفة</button>
      </div>
    </div>
  );
}

/* ---------- Room info ---------- */
/* ---------- Inbox ---------- */
type PrivateInboxMessage = { id: string; conversation_id: string; sender_id: string; body: string | null; media_url: string | null; message_type: string; created_at: string };
type PrivateInboxThread = { id: string; userId: string; name: string; avatar: string; preview: string; messages: PrivateInboxMessage[] };

export function InboxPanel({ onClose, userId }: { onClose: () => void; userId: string }) {
  const [threads, setThreads] = useState<PrivateInboxThread[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true); setError("");
    try {
      const { data: own, error: ownError } = await (supabase as any).from("private_conversation_members").select("conversation_id").eq("user_id", userId);
      if (ownError) throw ownError;
      const ids = [...new Set((own ?? []).map((x: any) => x.conversation_id).filter(Boolean))] as string[];
      if (!ids.length) { setThreads([]); return; }
      const [{ data: members, error: membersError }, { data: messages, error: messagesError }] = await Promise.all([
        (supabase as any).from("private_conversation_members").select("conversation_id,user_id").in("conversation_id", ids).neq("user_id", userId),
        (supabase as any).from("private_messages").select("id,conversation_id,sender_id,body,media_url,message_type,created_at").in("conversation_id", ids).is("deleted_at", null).order("created_at", { ascending: false }).limit(250),
      ]);
      if (membersError) throw membersError; if (messagesError) throw messagesError;
      const peerIds = [...new Set((members ?? []).map((x: any) => x.user_id))] as string[];
      const { data: profiles, error: profilesError } = peerIds.length
        ? await (supabase as any).from("profiles").select("id,display_name,name,avatar_url,avatar").in("id", peerIds)
        : { data: [], error: null };
      if (profilesError) throw profilesError;
      const next = (members ?? []).map((member: any) => {
        const profile = (profiles ?? []).find((x: any) => x.id === member.user_id);
        const list = (messages ?? []).filter((m: any) => m.conversation_id === member.conversation_id).sort((a: any,b: any) => a.created_at.localeCompare(b.created_at));
        const last = list[list.length - 1];
        return { id: member.conversation_id, userId: member.user_id, name: profile?.display_name || profile?.name || "مستخدم", avatar: profile?.avatar_url || profile?.avatar || "", preview: last?.body || (last?.media_url ? "مرفق" : "لا توجد رسائل"), messages: list } as PrivateInboxThread;
      }).sort((a: PrivateInboxThread,b: PrivateInboxThread) => (b.messages.at(-1)?.created_at || "").localeCompare(a.messages.at(-1)?.created_at || ""));
      setThreads(next);
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر تحميل الرسائل الخاصة"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); const channel = supabase.channel("private-inbox-"+userId).on("postgres_changes",{event:"*",schema:"public",table:"private_messages"},()=>void load()).subscribe(); return () => { void supabase.removeChannel(channel); }; }, [userId]);
  const thread = threads.find((x) => x.id === selected);
  return (
    <Sheet label="الرسائل الخاصة" onClose={onClose} className="mx-auto mb-5 w-[94%] max-h-[72%] rounded-2xl border border-gold/30 px-3 pb-4 pt-3 shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        {thread ? <button type="button" onClick={() => setSelected(null)} className="text-sm text-gold">رجوع</button> : <span className="text-xs text-muted-foreground">محادثاتك الخاصة</span>}
        <h2 className="text-lg font-black">{thread?.name ?? "الرسائل الخاصة"}</h2>
        <button type="button" onClick={() => void load()} className="rounded-full bg-panel-soft px-3 py-1 text-xs">تحديث</button>
      </div>
      {loading ? <p className="py-8 text-center text-sm text-muted-foreground">جارٍ تحميل الرسائل…</p> :
        error ? <p className="py-8 text-center text-xs text-destructive">{error}</p> :
        thread ? <div className="max-h-[52dvh] space-y-2 overflow-y-auto">
          {thread.messages.map((m) => <div key={m.id} className={cn("max-w-[88%] rounded-xl px-3 py-2 text-sm",m.sender_id===userId?"ms-auto bg-primary text-primary-foreground":"me-auto bg-panel-soft")}>
            {m.body || (m.media_url ? <a href={m.media_url} target="_blank" rel="noreferrer" className="text-gold underline">عرض المرفق</a> : "رسالة")}
            <time className="mt-1 block text-[9px] opacity-60" dir="ltr">{new Date(m.created_at).toLocaleString("ar-EG")}</time>
          </div>)}
        </div> :
        <div className="max-h-[54dvh] space-y-2 overflow-y-auto">
          {threads.length===0 ? <p className="py-8 text-center text-sm text-muted-foreground">لا توجد محادثات خاصة</p> : threads.map((t) => <button key={t.id} type="button" onClick={() => setSelected(t.id)} className="flex w-full items-center gap-3 rounded-xl border border-border/40 bg-panel-soft p-2.5 text-start">
            {t.avatar ? <ProfileAvatar userId={t.userId} src={t.avatar} className="size-10 rounded-full" /> : <span className="grid size-10 place-items-center rounded-full bg-primary"><MessageSquareText className="size-5"/></span>}
            <span className="min-w-0 flex-1"><UserDisplayName name={t.name} className="text-start text-sm" /><small className="block truncate text-muted-foreground">{t.preview}</small></span>
            <ChevronLeft className="size-4 text-gold"/>
          </button>)}
        </div>}
    </Sheet>
  );
}
