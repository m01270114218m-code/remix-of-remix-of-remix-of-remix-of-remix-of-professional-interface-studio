import {
  Armchair,
  ChevronLeft,
  ChevronRight,
  Check,
  ChevronUp,
  Crown,
  CircleHelp,
  Flame,
  History,
  Hexagon,
  ImagePlus,
  ListChecks,
  Lock,
  LockOpen,
  Medal,
  MessageSquareText,
  Minimize2,
  Music,
  Power,
  Shirt,
  Timer,
  Video,
  Volume2,
  VolumeX,
  X,
  EyeOff,
  Eye,
  Dices,
  Sprout,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { icon3d } from "@/components/rooms/icons3d";
import type { RoomIdentity } from "./data";

import { giftTier, toPages } from "@/lib/room";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";

import { GIFTS_PER_PAGE, GIFT_STRIP_TIERS, IMG, LEVELS, ME, PARTIES, type Gift } from "./data";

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
export type RoomEmojiAsset = { id: string; title: string; url: string };

const LEGACY_ROOM_EMOJIS = ["😀","😂","🥰","😍","😘","😎","😭","😡","🤔","👏","👍","👎","❤️","💕","💔","🔥","🎉","🌹","🙏","💯","🥳","🤩","😴","🤗","💋"];

export function EmojiPanel({ onClose, onPick, assets = [] }: { onClose: () => void; onPick: (e: string) => void; assets?: RoomEmojiAsset[] }) {
  return (
    <Sheet label="الإيموجي" onClose={onClose} className="px-5 pb-8 pt-8">
      <h2 className="text-base font-bold">الإيموجي</h2>
      <p className="mt-1 text-xs text-muted-foreground">الإيموجي الأصلية وإيموجي التطبيق المرفوعة.</p>
      <div className="mt-6 grid grid-cols-5 gap-y-6">
        {LEGACY_ROOM_EMOJIS.map((emoji, index) => (
          <button key={"legacy-" + index} type="button" aria-label={"إيموجي " + emoji} onClick={() => onPick(emoji)} className="mx-auto grid size-12 place-items-center text-[28px] transition-transform active:scale-90">
            {emoji}
          </button>
        ))}
        {assets.map((asset) => (
          <button key={asset.id} type="button" aria-label="الإيموجي" onClick={() => onPick("asset:" + asset.id)} className="mx-auto grid size-12 place-items-center transition-transform active:scale-90">
            <img src={asset.url} alt={asset.title} loading="lazy" className="size-11 object-contain" />
          </button>
        ))}
      </div>
    </Sheet>
  );
}
/* ---------- Room games ---------- */
export type RoomGameId = "roulette77" | "farmWheel";

export function GamesPanel({ onClose, onPick }: { onClose: () => void; onPick: (name: RoomGameId) => void }) {
  return (
    <Sheet label="ألعاب الغرفة" onClose={onClose} className="border-t border-white/20 bg-black/25 px-4 pb-8 pt-5 text-white shadow-lg backdrop-blur-md">
      <h2 className="text-xl font-bold">ألعاب الغرفة</h2>
      <p className="mt-1 text-xs text-white/85">الألعاب المتصلة برصيد حسابك الحقيقي</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => onPick("roulette77")} className="flex min-w-0 flex-col items-center gap-2 overflow-hidden rounded-2xl border border-gold/60 bg-black/25 p-2 shadow-lg backdrop-blur-sm active:scale-[.98]">
          <img src="https://hush-and-holler-hall.lovable.app/__l5e/assets-v1/c902d63e-4c92-4647-8f30-208eff5bf187/games.jpg" alt="" className="aspect-square w-full rounded-xl object-contain drop-shadow-lg" />
          <b className="text-sm">Roulette 77</b>
          <span className="text-[11px] text-white/85">بطيخ · زيتون · 77</span>
        </button>
        <button type="button" onClick={() => onPick("farmWheel")} className="flex flex-col items-center gap-2 rounded-2xl border border-gold/40 bg-panel-soft p-4">
          <img src="https://hush-and-holler-hall.lovable.app/__l5e/assets-v1/81ee7a5a-3297-4f83-8f10-394c48aa14ec/gamepad.png" alt="" className="aspect-square w-full rounded-xl object-contain drop-shadow-lg" />
          <b className="text-sm">عجلة المزرعة</b>
          <span className="text-[11px] text-white/85">رهان ونتائج مشتركة</span>
        </button>
      </div>
    </Sheet>
  );
}

export function GameEmbedPanel({ game, user, onClose, onWalletUpdated, onOpenWallet }: { game: RoomGameId; user: RoomIdentity; onClose: () => void; onWalletUpdated: () => void; onOpenWallet: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState("جارٍ توصيل حسابك بالمحفظة…");
  // Use the exact current production builds from the latest الوحدة العربية game integration.
  // Derive the message origin from the iframe URL so AUTH messages cannot be sent to a stale host.
  const gameUrl = game === "roulette77"
    ? "https://vox-royale-roulette-77-git-main-voice-play.vercel.app/?embed=room"
    : "https://arabic-copy-2026-12-15.vox-royale-social-club.pages.dev/farm-wheel-embed";
  const targetOrigin = new URL(gameUrl).origin;
  const readyType = game === "roulette77" ? "VOX_ROULETTE_READY" : "VOX_FARM_WHEEL_READY";
  const authType = game === "roulette77" ? "VOX_ROULETTE_AUTH" : "VOX_FARM_WHEEL_AUTH";
  useEffect(() => {
    let active = true;
    const handle = async (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== targetOrigin || !event.data) return;
      if (event.data.type === "VOX_OPEN_WALLET") {
        onOpenWallet();
        return;
      }
      if (event.data.type === (game === "roulette77" ? "VOX_ROULETTE_AUTH_OK" : "VOX_FARM_WHEEL_AUTH_OK")) {
        setStatus("الحساب متصل بالمحفظة");
        return;
      }
      if (event.data.type === (game === "roulette77" ? "VOX_ROULETTE_WALLET_UPDATED" : "VOX_FARM_WHEEL_WALLET_UPDATED")) {
        onWalletUpdated();
        return;
      }
      if (event.data.type !== readyType) return;
      const { data, error } = await supabase.auth.getSession();
      if (!active) return;
      const session = data.session;
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      if (error || !session?.access_token || !session.refresh_token || !supabaseUrl || !publishableKey) {
        setStatus("تعذر توصيل جلسة الحساب. أعد فتح اللعبة.");
        return;
      }
      frame.current?.contentWindow?.postMessage({
        type: authType,
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        supabaseUrl,
        publishableKey,
        user: { id: session.user.id, name: user.name, avatar: user.avatarUrl || "" },
      }, targetOrigin);
      setStatus("تم إرسال جلسة الحساب؛ جارٍ التحقق من الاتصال…");
    };
    window.addEventListener("message", handle);
    return () => { active = false; window.removeEventListener("message", handle); };
  }, [game, targetOrigin, readyType, authType, user.name, user.avatarUrl, onWalletUpdated, onOpenWallet]);
  return (
    <div
      role="dialog"
      aria-label={game === "roulette77" ? "Roulette 77" : "عجلة المزرعة"}
      className="absolute inset-0 z-[80] overflow-hidden bg-transparent"
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="absolute inset-x-0 bottom-0 h-[52%] overflow-hidden border-t border-white/20 bg-transparent shadow-[0_-10px_30px_rgba(0,0,0,.22)]">
        <iframe
          ref={frame}
          title={game === "roulette77" ? "Roulette 77" : "عجلة المزرعة"}
          src={gameUrl}
          className="absolute inset-0 size-full border-0 bg-transparent"
          allow="autoplay; fullscreen"
          allowFullScreen
          scrolling="no"
          allowTransparency
          style={{ background: "transparent", backgroundColor: "transparent", colorScheme: "normal" }}
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-3 py-2">
          <span className="rounded-full bg-black/65 px-3 py-1 text-[11px] font-bold text-white shadow">{game === "roulette77" ? "Roulette 77" : "عجلة المزرعة"}</span>
          <button type="button" aria-label="إغلاق اللعبة" onClick={onClose} className="pointer-events-auto grid size-10 place-items-center rounded-full border border-white/60 bg-black/85 text-white shadow-xl ring-2 ring-white/25 active:scale-95">
            <X className="size-6" strokeWidth={3} />
          </button>
        </div>
        <span className="sr-only" role="status">{status}</span>
      </div>
    </div>
  );
}

/* ---------- Gifts ---------- */
const QUANTITIES = [1, 10, 66, 99];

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

export function GiftVisual({ gift, className, staticPreview = false, playAudio = false }: { gift: Gift; className?: string; staticPreview?: boolean; playAudio?: boolean }) {
  if (gift.imageUrl && gift.mediaType?.startsWith("video/")) return <video src={gift.imageUrl} autoPlay={!staticPreview} loop={false} muted={!playAudio || staticPreview} playsInline preload="auto" onEnded={(e) => e.currentTarget.pause()} onLoadedMetadata={staticPreview ? (e) => { const video = e.currentTarget; if (Number.isFinite(video.duration) && video.duration > 0) { video.currentTime = Math.max(0, video.duration - 0.05); video.pause(); } } : undefined} className={cn("object-contain", className)} />;
  if (gift.imageUrl && gift.mediaType === "image/gif" && staticPreview) return <StaticGiftImage src={gift.imageUrl} className={className} />;
  if (gift.imageUrl && gift.mediaType?.startsWith("image/")) return <img src={gift.imageUrl} alt="" loading="lazy" className={cn("object-contain", className)} />;
  if (gift.mediaType?.startsWith("audio/")) return <><Sprite url={IMG.gifts} cols={4} rows={4} index={gift.sprite ?? 0} className={cn(className)} />{playAudio && gift.imageUrl ? <audio src={gift.imageUrl} autoPlay /> : null}</>;
  if (gift.imageUrl && gift.mediaType?.includes("svga")) return <SvgaAssetPlayer src={gift.imageUrl} className={cn("size-full", className)} loops={1} staticFrame={staticPreview} muteAudio={!playAudio || staticPreview} />;
  if (gift.emoji) return <span className={cn("flex items-center justify-center text-5xl", className)}>{gift.emoji}</span>;
  return <Sprite url={IMG.gifts} cols={4} rows={4} index={gift.sprite ?? 0} className={cn(className)} />;
}

export type Recipient = { no: number; name: string; img: string };
export type GiftBagItem = Gift & { quantity: number };

export function GiftsPanel({
  onClose,
  coins,
  recipients,
  initial,
  onSend,
  onSendFromBag,
  catalogGifts = [],
  giftBag = [],
  giftBoxBackground,
}: {
  onClose: () => void;
  coins: number;
  recipients: Recipient[];
  initial: number[];
  onSend: (gift: Gift, qty: number, targets: number[]) => void;
  onSendFromBag?: (gift: Gift, qty: number, targets: number[]) => void;
  catalogGifts?: Gift[];
  giftBag?: GiftBagItem[];
  giftBoxBackground?: string;
}) {
  const [tab, setTab] = useState(0);
  const [page, setPage] = useState(0);
  const pagesRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [showGiftBag, setShowGiftBag] = useState(false);
  const [picked, setPicked] = useState<number[]>(initial);
  const availableGifts = catalogGifts;
  const tabs = [
    { id: "static", label: "ثابتة", gifts: availableGifts.filter((gift) => gift.section === "normal") },
    { id: "animated", label: "فاخرة", gifts: availableGifts.filter((gift) => gift.section !== "normal" && gift.section !== "lucky") },
    { id: "lucky", label: "حظ", gifts: availableGifts.filter((gift) => gift.section === "lucky") },
  ];
  const current = showGiftBag ? { id: "bag", label: "حقيبتي", gifts: giftBag } : (tabs[tab] ?? tabs[0]);
  const pages = toPages(current?.gifts ?? [], 8);
  const goToPage = (i: number) => pagesRef.current?.children[i]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  const gift = current?.gifts.find((g) => g.id === selected) ?? null;
  const bagQuantity = showGiftBag ? giftBag.find((item) => item.id === gift?.id)?.quantity ?? 0 : 0;
  const quantityOptions = showGiftBag
    ? [...new Set([1, 2, 5, 10, Math.min(99, bagQuantity)].filter((value) => value > 0 && value <= bagQuantity))].sort((a, b) => a - b)
    : QUANTITIES;
  const targets = recipients.filter((r) => picked.includes(r.no)).map((r) => r.no);
  const all = recipients.length > 0 && targets.length === recipients.length;
  const total = gift && !showGiftBag ? gift.price * qty * targets.length : 0;
  const toggle = (no: number) => setPicked((p) => (p.includes(no) ? p.filter((x) => x !== no) : [...p, no]));
  return (
    <Sheet label="الهدايا" onClose={onClose} className="gift-surface gift-tray-anim max-h-[74%]">
      <div className="relative isolate overflow-hidden rounded-2xl">
        {giftBoxBackground ? <img src={giftBoxBackground} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 h-full w-full object-fill" /> : null}
        <div className="relative z-[1]">
      <div className="flex items-center gap-2 px-3 pb-1.5 pt-2.5">
        {recipients.length === 0 ? (
          <span className="flex-1 text-[11px] text-muted-foreground">لا يوجد أحد على الميك</span>
        ) : (
          <div role="group" aria-label="المستلمون" className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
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
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-panel/60 px-2 py-1 text-[11px] font-semibold ring-1 ring-gold/40">
          <Coin className="size-3.5" /> <span aria-label="رصيد العملات">{fmt(coins)}</span>
        </span>
      </div>
      <div role="tablist" aria-label="أقسام الهدايا" className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-3 pb-2">
        {tabs.map((t, i) => (
          <button key={t.id} type="button" role="tab" aria-selected={!showGiftBag && i === tab}
            onClick={() => { setShowGiftBag(false); setTab(i); setPage(0); setSelected(null); setQty(1); }}
            className={cn("flex h-7 shrink-0 items-center gap-1 rounded-full px-3 text-[11px]", !showGiftBag && i === tab ? "gold-button font-bold" : "bg-foreground/8 text-foreground/70")}>
            {t.id === "animated" && <Crown className="size-3" aria-hidden />}
            {t.label}
          </button>
        ))}
        <button type="button" role="tab" aria-selected={showGiftBag} onClick={() => { setShowGiftBag(true); setPage(0); setSelected(null); setQty(1); }}
          className={cn("flex h-7 shrink-0 items-center gap-1 rounded-full px-3 text-[11px]", showGiftBag ? "gold-button font-bold" : "bg-foreground/8 text-foreground/70")}>
          حقيبتي <span dir="ltr">({giftBag.reduce((sum, item) => sum + item.quantity, 0)})</span>
        </button>
      </div>
      {pages.length === 0 ? <p className="px-4 py-8 text-center text-xs text-muted-foreground">{showGiftBag ? "حقيبتك لا تحتوي على هدايا مستلمة" : "لا توجد هدايا في هذا القسم حاليًا"}</p> : null}
      <div
        key={current?.id}
        ref={pagesRef}
        onScroll={(e) => setPage(Math.round(Math.abs(e.currentTarget.scrollLeft) / e.currentTarget.clientWidth))}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {pages.map((items, pi) => (
          <div
            key={pi}
            role="group"
            aria-label={`صفحة الهدايا ${pi + 1}`}
            className="grid w-full shrink-0 snap-start grid-cols-4 content-start gap-1 px-2 pb-1.5"
          >
        {items.map((g) => {
          const active = g.id === selected;
          const vip = g.price >= 100000;
          return (
            <button
              key={g.id}
              type="button"
              aria-label={g.name}
              aria-pressed={active}
              onClick={() => setSelected(g.id)}
              className={cn(
                "relative flex min-w-0 flex-col items-center rounded-lg px-1 pb-0.5 pt-0.5",
                active ? "gift-tile-active" : vip ? "gift-tile-vip" : "gift-tile",
              )}
            >
              {vip ? (
                <Crown className="absolute end-1 top-1 z-10 size-3 fill-gold text-gold" aria-hidden />
              ) : (
                g.hot && <span className="absolute end-0 top-0 z-10 rounded-es-md rounded-se-lg bg-destructive px-1 text-[8px] font-bold leading-[13px]">حدث</span>
              )}
              <GiftVisual gift={g} staticPreview className="size-9 text-2xl" />
              <span className="w-full truncate text-center text-[9px] leading-3 text-foreground/85">{g.name}</span>
              <span className="flex items-center gap-0.5 text-[10px] font-bold leading-[14px] text-coin">
                {showGiftBag ? `×${(g as GiftBagItem).quantity}` : <>{fmt(g.price)} <Coin className="size-3" /></>}
              </span>
            </button>
          );
        })}
          </div>
        ))}
      </div>
      {pages.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 pb-2">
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
      <div className="flex items-center gap-2 border-t border-gold/25 bg-panel/70 px-3 pb-2.5 pt-1.5">
        <div role="radiogroup" aria-label="الكمية" className="flex items-center gap-0.5 rounded-full bg-foreground/8 p-0.5">
          {quantityOptions.map((q) => (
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
        <p className="min-w-0 flex-1 truncate text-center text-[10px] text-foreground/70">
          {gift && targets.length > 0 ? (
            showGiftBag ? <>في الحقيبة <span className="font-bold text-coin" dir="ltr">×{bagQuantity}</span></> : <>الإجمالي <span className="font-bold text-coin" aria-label="إجمالي التكلفة">{fmt(total)}</span></>
          ) : targets.length === 0 ? "اختر مستلمًا" : "اختر هدية"}
        </p>
        <button
          type="button"
          disabled={!gift || targets.length === 0 || (showGiftBag && (qty > bagQuantity || !onSendFromBag))}
          onClick={() => gift && (showGiftBag ? onSendFromBag?.(gift, qty, targets) : onSend(gift, qty, targets))}
          className="gold-button h-8 shrink-0 rounded-full px-5 text-[13px] font-bold disabled:opacity-45"
        >
          {showGiftBag ? "إرسال من الحقيبة" : "إرسال"}{targets.length > 1 ? ` (${targets.length})` : ""}
        </button>
      </div>
        </div>
      </div>
    </Sheet>
  );
}

/**
 * The sent gift appears in the middle of the room, then flies to each recipient's picture and disappears there.
 * A repeated send (`fast`) skips the pause and shoots straight from the repeat button.
 */
export function GiftFlight({ gift, targets, fast, qty = 1 }: { gift: Gift; targets: number[]; fast: boolean; qty?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [moves, setMoves] = useState<{ no: number; dx: number; dy: number }[] | null>(null);
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    setMoves(
      targets.flatMap((no) => {
        const r = document.querySelector(`[data-seat="${no}"]`)?.getBoundingClientRect();
        return r ? [{ no, dx: r.left + r.width / 2 - cx, dy: r.top + r.height / 2 - cy }] : [];
      }),
    );
  }, [targets]);
  const first = moves?.[0];
  const durationMs = Math.max(1200, Math.min(60000, Number(gift.durationMs) || 2000));
  const sprayCount = Math.min(Math.max(0, qty - 1), 24);
  return (
    <div ref={ref} data-fast={fast} className="pointer-events-none absolute inset-0 z-30">
      {first ? (
        <span
          className="absolute left-1/2 top-1/2 -ml-24 -mt-24 block size-48 animate-gift-to-seat"
          style={{ "--dx": `${first.dx}px`, "--dy": `${first.dy}px`, animationDuration: `${durationMs}ms` } as CSSProperties}
        >
          <GiftVisual gift={gift} playAudio className="gift-glow size-full text-9xl" />
        </span>
      ) : null}
      {sprayCount > 0 ? Array.from({ length: sprayCount }, (_, i) => {
        const target = moves?.[i % Math.max(1, moves.length)] ?? first;
        return (
          <span
            key={i}
            className="absolute bottom-[70px] left-1/2 -ml-7 size-14 animate-gift-spray"
            style={{
              "--dx": `${target?.dx ?? 0}px`,
              "--dy": `${target?.dy ?? 0}px`,
              animationDelay: `${(durationMs + 50 + i * 25) / 1000}s`,
              animationDuration: `${Math.min(600, Math.max(220, durationMs * 0.16))}ms`,
            } as CSSProperties}
          >
            <GiftVisual gift={gift} className="gift-glow size-full" />
          </span>
        );
      }) : null}
      {qty > 25 ? (
        <span className="absolute bottom-[118px] left-1/2 -translate-x-1/2 rounded-full border border-gold/60 bg-black/80 px-3 py-1 text-xs font-bold text-gold-light shadow-lg" dir="ltr">
          +{(qty - 25).toLocaleString("en-US")}
        </span>
      ) : null}
    </div>
  );
}

/** The strip that announces a gift: who sent it, who received it, the gift and how many so far. */
export function GiftBanner({ gift, to, total }: { gift: Gift; to: Recipient[]; total: number }) {
  const first = to[0];
  if (!first) return null;
  const toLabel = to.length === 1 ? first.name : `${to.length} أشخاص`;
  const tier = giftTier(total, GIFT_STRIP_TIERS);
  const strip = ["", "gift-banner-2", "gift-banner-3", "gift-banner-4"][tier];
  return (
    <div
      role="status"
      aria-label={`${ME.name} أرسل ${gift.name} ×${total} إلى ${toLabel}`}
      className="pointer-events-none absolute start-2 top-[47%] z-30 flex animate-banner-in items-center"
    >
      <div key={tier} data-tier={tier} className={cn("gift-banner flex h-11 items-center gap-1.5 rounded-full py-1 pe-12 ps-1", strip, (tier === 1 || tier === 2) && "animate-tier-up")}>
        {tier === 3 && <Crown className="absolute -top-2.5 start-3 z-10 size-4 -rotate-12 fill-coin text-coin drop-shadow" aria-hidden />}
        <span className="gold-ring shrink-0 rounded-full p-[1.5px]">
          <img src={IMG.avatar} alt="" className="size-8 rounded-full object-cover" />
        </span>
        <span className="min-w-0 max-w-[92px]">
          <span className="block truncate text-[11px] font-bold leading-[14px]">{ME.name}</span>
          <span className="gift-banner-sub block truncate text-[10px] leading-[13px]">أرسل إلى {toLabel}</span>
        </span>
        <span className="flex shrink-0 -space-x-2.5 rtl:space-x-reverse">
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
        </span>
      </div>
      <GiftVisual gift={gift} className="gift-glow -ms-11 size-14 shrink-0 text-4xl" />
      <span key={total} dir="ltr" className={cn("combo-number ms-1 animate-combo-pop font-black italic leading-none", tier >= 2 ? "text-4xl" : "text-3xl", tier === 3 && "combo-number-fire")}>
        ×{total}
      </span>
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
  | "mode" | "pk" | "music" | "background" | "frame" | "video" | "public"
  | "request" | "counter" | "chat" | "settings" | "log" | "mute" | "number" | "frameSettings" | "effects";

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
          active && "bg-black border border-gold/50 text-gold",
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
  showHearts,
  requestMode,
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
  showHearts: boolean;
  requestMode: boolean;
}) {
  const fun: { a: ToolAction; label: string; i: number }[] = [
    ...(canManageRoom ? [{ a: "mode" as ToolAction, label: "نمط الغرفة", i: 0 }] : []),
    ...(canManageRoom ? [{ a: "pk" as ToolAction, label: "PK الغرفة", i: 2 }] : []),
  ];
  return (
    <Sheet label="أدوات الغرفة" onClose={onClose} className="px-4 pb-8 pt-5">
      <h2 className="text-xl font-bold">ترفيه</h2>
      <div className="mt-4 grid grid-cols-5 gap-y-4">
        {fun.map((f) => (
          <button key={f.a} type="button" onClick={() => onAction(f.a)} className="flex flex-col items-center gap-2">
            <Sprite url={IMG.fun} cols={2} rows={2} index={f.i} className="size-14 mix-blend-lighten" />
            <span className="text-xs text-muted-foreground">{f.label}</span>
          </button>
        ))}
      </div>
      <h2 className="mt-6 text-xl font-bold">الأدوات الأساسية</h2>
      <div className="mt-5 grid grid-cols-5 gap-y-6">
        <ToolButton label="موسيقى" onClick={() => onAction("music")}><Music className="size-6" /></ToolButton>
        {isRoomOwner && <ToolButton label="خلفية الغرفة" onClick={() => onAction("background")}><Shirt className="size-6" /></ToolButton>}
        {isRoomOwner && <ToolButton label="إطار الغطاء" onClick={() => onAction("frame")}><ImagePlus className="size-6" /></ToolButton>}
        {isRoomOwner && <ToolButton label="فيديو" badge="NEW" onClick={() => onAction("video")}><Video className="size-6" /></ToolButton>}
        {isRoomOwner && <ToolButton label={isPrivate ? "غرفة خاصة" : "غرفة عامة"} active={isPrivate} onClick={() => onAction("public")}>
          {isPrivate ? <Lock className="size-6" /> : <LockOpen className="size-6" />}
        </ToolButton>}
        {isRoomOwner && <ToolButton label="طلب الميك" active={requestMode} onClick={() => onAction("request")}><Armchair className="size-6" /></ToolButton>}
        {isRoomOwner && <ToolButton label="العداد" badge="جميع" sub={showHearts ? "مفعّل" : "متوقف"} onClick={() => onAction("counter")}>
          <ListChecks className="size-6" />
        </ToolButton>}
        {canManageRoom && <ToolButton label="إعداد الدردشة" onClick={() => onAction("chat")}><MessageSquareText className="size-6" /></ToolButton>}
        {canManageRoom && <ToolButton label="اعدادات" onClick={() => onAction("settings")}><Hexagon className="size-6" /></ToolButton>}
        {canManageRoom && <ToolButton label="سجل تشغيلات الغرفه" onClick={() => onAction("log")}><History className="size-6" /></ToolButton>}
      </div>
      <h2 className="mt-6 text-xl font-bold">اعدادات</h2>
      <div className="mt-5 grid grid-cols-5 gap-y-6">
        <ToolButton label="كتم" active={muted} onClick={() => onAction("mute")}>
          {muted ? <VolumeX className="size-6" /> : <Volume2 className="size-6" />}
        </ToolButton>
        <ToolButton label="رقم الحظ" badge="مجانا" onClick={() => onAction("number")}>
          <span className="text-xl font-bold">12</span>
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
  onPick,
}: {
  onClose: () => void;
  onExit: () => void;
  onPick: (name: string) => void;
}) {
  return (
    <div className="absolute inset-0 z-40 bg-panel/60" dir="ltr">
      <button type="button" aria-label="إغلاق" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div role="dialog" aria-label="المزيد من الحفلات" className="no-scrollbar relative h-full w-1/2 animate-drawer-in overflow-y-auto bg-card px-4 pb-6 pt-12" dir="rtl">
        <div className="flex justify-around">
          <button type="button" aria-label="تصغير الغرفة" onClick={onClose} className="flex size-12 items-center justify-center rounded-full bg-primary">
            <Minimize2 className="size-6" />
          </button>
          <button type="button" aria-label="الخروج من الغرفة" onClick={onExit} className="flex size-12 items-center justify-center rounded-full bg-primary">
            <Power className="size-6" />
          </button>
        </div>
        <h2 className="mt-5 text-muted-foreground">المزيد من الحفلات</h2>
        <div className="mt-3 space-y-4">
          {PARTIES.map((p) => (
            <button key={p.name} type="button" onClick={() => onPick(p.name)} className="relative block w-full overflow-hidden rounded-2xl">
              <img src={p.img} alt={p.name} loading="lazy" className="aspect-square w-full object-cover" />
              <span className="absolute bottom-2 left-3 text-sm font-bold" dir="ltr">{p.count} ıl</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Room info ---------- */
/* ---------- Inbox ---------- */
type PrivateInboxMessage = { id: string; conversation_id: string; sender_id: string; body: string | null; media_url: string | null; message_type: string; created_at: string };
type PrivateInboxThread = { id: string; userId: string; name: string; avatar: string; preview: string; messages: PrivateInboxMessage[] };

export function InboxPanel({ onClose, userId, initialUserId }: { onClose: () => void; userId: string; initialUserId?: string }) {
  const [threads, setThreads] = useState<PrivateInboxThread[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");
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
  const openPeer = async (peerId: string) => {
    if (!peerId || peerId === userId) return;
    setLoading(true); setError("");
    try {
      const { data: conversationId, error: conversationError } = await (supabase as any).rpc("get_or_create_private_conversation", { p_other_user_id: peerId });
      if (conversationError) throw conversationError;
      const [{ data: messages, error: messagesError }, { data: profile, error: profileError }] = await Promise.all([
        (supabase as any).from("private_messages").select("id,conversation_id,sender_id,body,media_url,message_type,created_at").eq("conversation_id", conversationId).is("deleted_at", null).order("created_at", { ascending: true }).limit(100),
        (supabase as any).from("profiles").select("id,display_name,name,avatar_url,avatar").eq("id", peerId).single(),
      ]);
      if (messagesError) throw messagesError; if (profileError) throw profileError;
      const thread = { id: conversationId, userId: peerId, name: profile.display_name || profile.name || "مستخدم", avatar: profile.avatar_url || profile.avatar || "", preview: messages?.at(-1)?.body || "ابدأ المحادثة", messages: messages ?? [] } as PrivateInboxThread;
      setThreads((current) => [thread, ...current.filter((x) => x.id !== conversationId)]);
      setSelected(conversationId);
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر فتح المحادثة"); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    void load();
    const channel = supabase.channel("private-inbox-" + userId)
      .on("postgres_changes", { event: "*", schema: "public", table: "private_messages" }, () => { void load(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId]);
  useEffect(() => { if (initialUserId && initialUserId !== userId) void openPeer(initialUserId); }, [initialUserId, userId]);
  const thread = threads.find((x) => x.id === selected);
  const sendReply = async (event: FormEvent) => {
    event.preventDefault();
    const body = draft.trim().slice(0, 500);
    if (!body || !thread || sending) return;
    setSending(true);
    try {
      const { error: sendError } = await (supabase as any).from("private_messages").insert({
        conversation_id: thread.id, sender_id: userId, body, message_type: "text",
      });
      if (sendError) throw sendError;
      setDraft("");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر إرسال الرد"); }
    finally { setSending(false); }
  };
  return (
    <Sheet label="الرسائل الخاصة" onClose={onClose} className="mx-auto mb-5 w-[94%] max-h-[78%] rounded-2xl border border-gold/30 px-3 pb-4 pt-3 shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        {thread ? <button type="button" onClick={() => setSelected(null)} className="text-sm text-gold">رجوع</button> : <span className="text-xs text-muted-foreground">محادثاتك الخاصة</span>}
        <h2 className="text-lg font-black">{thread?.name ?? "الرسائل"}</h2>
        <button type="button" onClick={() => void load()} className="rounded-full bg-panel-soft px-3 py-1 text-xs">تحديث</button>
      </div>
      {!thread && (
        <div className="mb-3 grid grid-cols-4 gap-2 rounded-xl bg-panel-soft px-2 py-3">
          <Link to="/cp" onClick={onClose} className="flex flex-col items-center gap-1"><img src={icon3d.relation} alt="" className="size-10 object-contain"/><span className="text-[11px]">العلاقة</span></Link>
          <Link to="/records/rewards" search={{}} onClick={onClose} className="flex flex-col items-center gap-1"><img src={icon3d.rewards} alt="" className="size-10 object-contain"/><span className="text-[11px]">المكافأة</span></Link>
          <Link to="/settings/about" onClick={onClose} className="flex flex-col items-center gap-1"><img src={icon3d.official} alt="" className="size-10 object-contain"/><span className="text-[11px]">رسمي</span></Link>
          <Link to="/events" onClick={onClose} className="flex flex-col items-center gap-1"><img src={icon3d.announce} alt="" className="size-10 object-contain"/><span className="text-[11px]">إعلان</span></Link>
        </div>
      )}
      {loading ? <p className="py-8 text-center text-sm text-muted-foreground">جارٍ تحميل الرسائل…</p> :
        error ? <p className="py-3 text-center text-xs text-destructive">{error}</p> : null}
      {!loading && thread ? (
        <>
          <div className="max-h-[43dvh] space-y-2 overflow-y-auto py-1">
            {thread.messages.map((m) => <div key={m.id} className={cn("max-w-[88%] rounded-xl px-3 py-2 text-sm", m.sender_id === userId ? "ms-auto bg-primary text-primary-foreground" : "me-auto bg-panel-soft")}>
              {m.body || (m.media_url ? <a href={m.media_url} target="_blank" rel="noreferrer" className="text-gold underline">عرض المرفق</a> : "رسالة")}
              <time className="mt-1 block text-[9px] opacity-60" dir="ltr">{new Date(m.created_at).toLocaleString("ar-EG")}</time>
            </div>)}
            {thread.messages.length === 0 && <p className="py-5 text-center text-xs text-muted-foreground">ابدأ المحادثة برسالة</p>}
          </div>
          <form onSubmit={sendReply} className="mt-3 flex items-center gap-2 border-t border-sheet-line pt-3">
            <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={500} placeholder="اكتب رسالة…" className="h-10 min-w-0 flex-1 rounded-full border border-sheet-line bg-panel-soft px-4 text-sm text-sheet-foreground outline-none placeholder:text-sheet-muted"/>
            <button type="submit" disabled={!draft.trim() || sending} className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"><MessageSquareText className="size-4"/></button>
          </form>
        </>
      ) : !loading && !thread ? (
        <div className="max-h-[45dvh] space-y-2 overflow-y-auto">
          {threads.length === 0 ? <p className="py-5 text-center text-sm text-muted-foreground">لا توجد محادثات خاصة بعد</p> : threads.map((t) => <button key={t.id} type="button" onClick={() => setSelected(t.id)} className="flex w-full items-center gap-3 rounded-xl border border-border/40 bg-panel-soft p-2.5 text-start">
            {t.avatar ? <img src={t.avatar} alt="" className="size-10 rounded-full object-cover"/> : <span className="grid size-10 place-items-center rounded-full bg-primary"><MessageSquareText className="size-5"/></span>}
            <span className="min-w-0 flex-1"><b className="block truncate text-sm">{t.name}</b><small className="block truncate text-muted-foreground">{t.preview}</small></span>
            <ChevronLeft className="size-4 text-gold"/>
          </button>)}
        </div>
      ) : null}
    </Sheet>
  );
}
