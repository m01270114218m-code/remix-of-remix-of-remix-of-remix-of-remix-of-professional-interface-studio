import {
  Flame,
  ChevronUp,
  Heart,
  Home,
  LayoutGrid,
  Lock,
  Minimize2,
  MessageCircleMore,
  Mic,
  MicOff,
  Power,
  Send,
  Smile,
  Trophy,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { useMic } from "@/hooks/use-mic";
import { useRoomSync } from "@/hooks/use-room-sync";
import {
  createRoom,
  leaveSeat,
  vacateSeat,
  roomLevel,
  setMic,
  setSeatCount,
  takeSeat,
  type Seat,
} from "@/lib/room";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { fetchBubble, fetchEntries, fetchFrame, fetchLevelEntrance, fetchRoomEmojis, type ProfileCatalogAsset } from "@/lib/rooms-data";
import { levelAsset } from "@/lib/level-assets";
import { AvatarFrame, UserDisplayName } from "@/components/rooms/bits";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { ErrorReportButton } from "@/components/app/ErrorReportButton";

import { BACKGROUNDS, DEFAULT_MODE, DEFAULT_TAG, GUESTS, IMG, LEVELS, ME, setRoomUser, OFF_MIC, ROOM_MODES, type Background, type Gift, type Guest, type RoomIdentity, giftBoxTabForGift } from "./data";
import {
  Coin,
  EmojiPanel,
  GamesPanel,
  GiftFlight,
  ComboButton,
  LevelPanel,
  PartiesDrawer,
  SeatMenu,
  Sprite,
  ToolsPanel,
  type Recipient,
  type ToolAction,
} from "./panels";

import { RoomModeSheet } from "./fun-panels";
import { Sheet } from "./panels";
import { PasswordDialog, RoomEntryPasswordDialog, RoomInfo, TagBadge, type KickedMember, type Member, type RoomInfoState } from "./info-pages";
import { UserCard, type CardUser } from "./user-card";
import { InviteSheet } from "./invite-sheet";
import { WorldGiftBanner, type Broadcast } from "./world-banner";
import { RoomGameFrame, type RoomGameId } from "./RoomGameFrame";
import { GiftBoxOriginalPanel } from "./GiftBoxOriginalPanel";
import { BackgroundPage, MusicSheet, type Track } from "./room-pages";
import {
  ChatSettingsSheet,
  EffectsSheet,
  FramesSheet,
  RestrictionsSheet,
  type EffectFlags,
} from "./tool-panels";

type Panel =
  | null | "emoji" | "games" | "giftbox" | "tools" | "level" | "ranking" | "parties" | "input" | "info"
  | "mode" | "effects" | "frames" | "log" | "chatSettings" | "backgrounds" | "music" | "members";
type Msg = { id: number; kind: "share" | "join" | "chat" | "gift" | "lucky"; text: string; senderId?: string; senderName?: string };
type Tab = "all" | "chat" | "gift";
/** How long the repeat-send button stays after a gift. */
const COMBO_SECONDS = 5;

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "chat", label: "الدردشة" },
  { id: "gift", label: "المكافآت" },
];

function SofaIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M7 5h10a3 3 0 0 1 3 3v2.2a2.5 2.5 0 0 0-2 2.45V14H6v-1.35a2.5 2.5 0 0 0-2-2.45V8a3 3 0 0 1 3-3Z" />
      <path d="M3.5 11.5A1.5 1.5 0 0 1 5 13v2h14v-2a1.5 1.5 0 0 1 3 0v4a1 1 0 0 1-1 1h-1v1.2a.8.8 0 0 1-1.6 0V18H5.6v1.2a.8.8 0 0 1-1.6 0V18H3a1 1 0 0 1-1-1v-4a1.5 1.5 0 0 1 1.5-1.5Z" />
    </svg>
  );
}

/** A seated person's photo with only their actually equipped frame. */
function SeatPhoto({ src, name, frame }: { src: string; name: string; frame?: ProfileCatalogAsset | null }) {
  if (frame) {
    return (
      <span className="relative block size-full rounded-full">
        <img src={src || IMG.avatar} alt={name} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = IMG.avatar; }} className="relative z-0 size-full rounded-full object-cover" />
        <AvatarFrame asset={frame} mic />
      </span>
    );
  }
  return (
    <span className="gold-ring absolute left-1/2 top-1/2 block size-[92%] -translate-x-1/2 -translate-y-1/2 rounded-full p-[2px]">
      <img src={src || IMG.avatar} alt={name} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = IMG.avatar; }} className="size-full rounded-full object-cover" />
    </span>
  );
}

function SeatView({
  seat,
  guest,
  compact,
  mine,
  authUserId,
  guestAdmin,
  guestMuted,
  micOn,
  speaking,
  staticFrame,
  frame,
  voiceWave,
  emoji,
  emojiKey,
  showHearts,
  supportValue,
  onClick,
}: {
  seat: Seat;
  guest: Guest | undefined;
  compact: boolean;
  mine: boolean;
  authUserId: string;
  guestAdmin: boolean;
  guestMuted: boolean;
  micOn: boolean;
  speaking: boolean;
  staticFrame: boolean;
  frame?: ProfileCatalogAsset | null;
  voiceWave?: { url: string; mime: string; width: number; size: number; speed: number } | null;
  emoji: string | null;
  emojiKey: number;
  showHearts: boolean;
  supportValue: number;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={onClick}
        data-seat={seat.no}
        data-seat-avatar={seat.no}
        aria-label={mine ? "مقعدي" : guest ? `ملف ${guest.name}` : `المقعد ${seat.no}${seat.locked ? " مغلق" : ""}`}
        className={cn(
          "relative z-0 flex items-center justify-center rounded-full",
          compact ? "size-10" : "size-12",
        )}
      >
        {speaking && !staticFrame && voiceWave?.url ? (
          <span aria-hidden="true" className="pointer-events-none absolute left-[calc(50%+20px)] top-[calc(50%+22px)] z-0 block -translate-x-1/2 -translate-y-1/2" style={{ width: voiceWave.width, height: voiceWave.width, transform: `translate(-50%, -50%) scale(${voiceWave.size})`, animationDuration: `${1 / Math.max(.25, voiceWave.speed)}s` }}>
            {voiceWave.mime.toLowerCase().includes("svga") ? <SvgaAssetPlayer src={voiceWave.url} className="size-full" loops={0} muteAudio /> : voiceWave.mime.toLowerCase().startsWith("video/") ? <video src={voiceWave.url} autoPlay muted loop playsInline className="size-full object-contain" /> : <img src={voiceWave.url} alt="" className="size-full object-contain" />}
          </span>
        ) : speaking && !staticFrame ? (
          <>
            <span className="absolute -inset-1 animate-mic-ripple rounded-full border-2 border-mint" />
            <span className="absolute -inset-1 animate-mic-ripple rounded-full border-2 border-mint [animation-delay:0.5s]" />
          </>
        ) : null}
        {mine || guest ? (
          <span className="relative z-10 block size-full scale-[0.96]">
            <SeatPhoto src={mine ? IMG.avatar : (guest?.img || IMG.avatar)} name={mine ? ME.name : (guest?.name ?? "")} frame={frame} />
          </span>
        ) : (
          <span className="seat-glass relative flex size-full items-center justify-center overflow-hidden rounded-full">
            <span aria-hidden className="seat-shine absolute inset-x-[14%] top-[5%] h-[42%] rounded-full" />
            {seat.locked ? (
              <Lock className="seat-icon relative size-5 fill-foreground/80 text-foreground/80" aria-hidden />
            ) : (
              <SofaIcon className="seat-icon relative size-6 text-foreground/80" />
            )}
          </span>
        )}
        {(mine && !micOn) || (guest && guestMuted) ? (
          <span
            className="absolute -left-1 -bottom-1 z-30 flex size-5 items-center justify-center rounded-full border border-[#f5d27a] bg-[#8f2028] text-white shadow-[0_2px_7px_rgba(0,0,0,.75)]"
            aria-label="الميك مكتوم"
            title="الميك مكتوم"
          >
            <MicOff className="size-3" aria-hidden />
          </span>
        ) : null}
        {mine && emoji && <span key={emojiKey} className="absolute inset-0 z-20 flex animate-pop-in items-center justify-center">{emoji.startsWith("http") ? <img src={emoji} alt="" className="size-10 object-contain drop-shadow-lg" /> : <span className="text-4xl">{emoji}</span>}</span>}
      </button>
      <div className={cn("flex w-full max-w-full items-center justify-center gap-1 px-0.5 leading-[14px] text-white", compact ? "mt-1 text-[12px] font-medium" : "mt-1.5 text-[12px] font-medium")}>
        <UserDisplayName name={(mine ? ME.name : guest?.name)?.trim() || `No.${seat.no}`} uid={mine ? authUserId : guest?.uid} vip={0} className="text-[12px] font-medium" />
        {guestAdmin && (
          <span className="shrink-0 rounded-full border border-sky-200/70 bg-sky-500/90 px-1 py-px text-[8px] font-bold leading-[10px] text-white shadow-sm">
            مشرف
          </span>
        )}
      </div>
      {showHearts && (
        <span dir="ltr" className={cn("flex h-3 w-[43px] items-center justify-between rounded-full bg-panel/35 ps-2.5 text-[9px] leading-none", compact ? "mt-0.5" : "mt-1")}>
          <span>{new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(Math.max(0, supportValue))}</span>
          <Heart className="heart-3d size-3.5 fill-heart text-heart" aria-hidden />
        </span>
      )}
    </div>
  );
}

type GameWinner = { id: string; name: string; avatar?: string; amount: number; game: string; icon: number; outcome?: string };

 /** The same-size room strip, driven by live Supabase gift and game events. */
function WinBanner({ wins, luxury, own, winner, onHide, onGiftDone, onWinnerDone, giftStripUrl, giftStripMime, giftBarSoundUrl, currentRoomId, giftBarConfig, gameStripUrl, gameStripMime, roomStripUrl, roomStripMime, famousStripUrl, famousStripMime, rouletteWinStripUrl, rouletteWinStripMime, rouletteSevenImageUrl, rouletteSevenImageMime, rouletteGameImageUrl, farmGameImageUrl, farmWinStripUrl, farmWinStripMime, gameStripWidth, gameStripHeight, luckyCoinRain, luckyCoinHeight }: {
  wins: boolean;
  luxury: boolean;
  own: Broadcast | null;
  winner: GameWinner | null;
  onHide: () => void;
  onGiftDone: () => void;
  onWinnerDone: () => void;
  giftStripUrl: string | null;
  giftStripMime: string;
  giftBarSoundUrl: string | null;
  currentRoomId: string;
  giftBarConfig: Record<string, unknown>;
  gameStripUrl: string | null;
  gameStripMime: string;
  roomStripUrl: string | null;
  roomStripMime: string;
  famousStripUrl: string | null;
  famousStripMime: string;
  rouletteWinStripUrl: string | null;
  rouletteWinStripMime: string;
  rouletteSevenImageUrl: string | null;
  rouletteSevenImageMime: string;
  rouletteGameImageUrl: string | null;
  farmGameImageUrl: string | null;
  farmWinStripUrl: string | null;
  farmWinStripMime: string;
  gameStripWidth: number;
  gameStripHeight: number;
  luckyCoinRain: boolean;
  luckyCoinHeight: number;
}) {
  const [tick, setTick] = useState(0);
  const [allowed, setAllowed] = useState(false);
  const lastTurn = useRef<"gift" | "winner" | null>(null);
  const onGiftDoneRef = useRef(onGiftDone);
  const onWinnerDoneRef = useRef(onWinnerDone);
  onGiftDoneRef.current = onGiftDone;
  onWinnerDoneRef.current = onWinnerDone;
  const advanceTurnRef = useRef<() => void>(() => undefined);
  advanceTurnRef.current = () => {
    const previous = lastTurn.current;
    lastTurn.current = null;
    if (previous === "gift") onGiftDoneRef.current();
    if (previous === "winner") onWinnerDoneRef.current();
    setTick((value) => value + 1);
  };
  const touchStartX = useRef<number | null>(null);
  const swipeProps = {
    onTouchStart: (event: TouchEvent<HTMLElement>) => { touchStartX.current = event.changedTouches[0]?.clientX ?? null; },
    onTouchEnd: (event: React.TouchEvent<HTMLElement>) => {
      const endX = event.changedTouches[0]?.clientX;
      if (touchStartX.current !== null && endX !== undefined && Math.abs(endX - touchStartX.current) > 36) advanceTurnRef.current();
      touchStartX.current = null;
    },
  };
  useEffect(() => {
    setAllowed(true);
  }, []);
  const giftCategory = own?.category ?? (own?.lucky ? "luck" : "all");
  const luckyGiftTurn = giftCategory === "luck";
  const famousGiftTurn = giftCategory === "famous";
  const barPrefix = luckyGiftTurn ? "lucky_bar" : famousGiftTurn ? "famous_bar" : "luxury_bar";
  const giftTurnEnabled = luckyGiftTurn
    ? giftBarConfig.lucky_enabled !== false && giftBarConfig.lucky_bar_enabled !== false
    : famousGiftTurn ? giftBarConfig.famous_bar_enabled !== false : giftBarConfig.luxury_bar_enabled !== false;
  const giftTurn = !!own && luxury && giftTurnEnabled;
  useEffect(() => {
    if (giftTurn) return;
    const pendingGift = !!own && luxury;
    const pendingWinner = !!wins && !!winner;
    if (!pendingGift && !pendingWinner) return;
    const prefix = pendingGift
      ? luckyGiftTurn ? "lucky_bar" : famousGiftTurn ? "famous_bar" : "luxury_bar"
      : winner?.game === "عجلة المزرعة" ? "farm_wheel_win_bar" : "roulette_win_bar";
    const configured = Number(giftBarConfig[prefix + "_duration_seconds"]);
    const duration = Math.max(1, Math.min(60, Number.isFinite(configured) && configured > 0 ? configured : pendingGift ? 7 : 5));
    const timer = window.setTimeout(() => advanceTurnRef.current(), pendingGift ? 250 : duration * 1000);
    return () => window.clearTimeout(timer);
  }, [giftTurn, own?.id, luxury, wins, winner?.id, giftBarConfig, luckyGiftTurn, famousGiftTurn]);
  if (own && luxury) lastTurn.current = "gift";
  if (giftTurn) {
    const selectedStripUrl = luckyGiftTurn ? giftStripUrl : famousGiftTurn ? famousStripUrl : roomStripUrl;
    return <WorldGiftBanner
      key={own.id}
      item={own}
      bannerUrl={selectedStripUrl ?? undefined}
      bannerMime={luckyGiftTurn ? giftStripMime : famousGiftTurn ? famousStripMime : roomStripMime}
      soundUrl={luckyGiftTurn && own.sourceRoomId === currentRoomId ? giftBarSoundUrl ?? undefined : undefined}
      width={Number(giftBarConfig[barPrefix + "_width"]) || 460}
      height={Number(giftBarConfig[barPrefix + "_height"]) || 96}
      speed={Number(giftBarConfig[barPrefix + "_speed"]) || 1}
      durationSeconds={Math.max(1, Math.min(60, Number(giftBarConfig[barPrefix + "_duration_seconds"]) || 7))}
      position={String(giftBarConfig[barPrefix + "_position"] || "top")}
      startNumber={Number(giftBarConfig[barPrefix + "_start_number"]) || 1}
      chancePercent={luckyGiftTurn ? Number(giftBarConfig.lucky_chance_percent ?? giftBarConfig.lucky_rtp ?? 0) : 0}
      onSwipe={() => advanceTurnRef.current()}
    />;
  }
  if (!allowed || !wins || !winner) return null;
  lastTurn.current = "winner";
  const farm = winner.game === "عجلة المزرعة";
  const enabled = farm ? giftBarConfig.farm_wheel_win_bar_enabled !== false : giftBarConfig.roulette_win_bar_enabled !== false;
  if (!enabled) return null;
  const minimum = Math.max(0, Number(giftBarConfig[farm ? "farm_wheel_win_min_coins" : "roulette_win_min_coins"]) || 0);
  if (winner.amount < minimum) return null;
  const configuredUrl = farm ? farmWinStripUrl : rouletteWinStripUrl;
  const configuredMime = farm ? farmWinStripMime : rouletteWinStripMime;
  const selectedGameArtwork = farm ? farmGameImageUrl : rouletteGameImageUrl;
  const winnerUrl = configuredUrl ?? selectedGameArtwork ?? gameStripUrl;
  const winnerMime = configuredUrl ? configuredMime : selectedGameArtwork ? "image/*" : gameStripMime;
  if (!winnerUrl) return null;
  const width = Number(giftBarConfig[farm ? "farm_wheel_win_bar_width" : "roulette_win_bar_width"]) || gameStripWidth;
  const height = Number(giftBarConfig[farm ? "farm_wheel_win_bar_height" : "roulette_win_bar_height"]) || gameStripHeight;
  const speed = Number(giftBarConfig[farm ? "farm_wheel_win_bar_speed" : "roulette_win_bar_speed"]) || 1;
  const chanceSettings = (giftBarConfig[farm ? "farm_wheel_game_chances" : "roulette_game_chances"] ?? {}) as Record<string, unknown>;
  const outcomeKey = String(winner.outcome ?? "").trim().toLowerCase();
  const winChancePercent = Number(chanceSettings["chance_" + outcomeKey] ?? giftBarConfig[farm ? "farm_wheel_win_chance_percent" : "roulette_win_chance_percent"] ?? giftBarConfig[farm ? "farm_wheel_chance_percent" : "roulette_chance_percent"] ?? 0);
  return (
    <button
      key={winner.id + "-" + tick}
      type="button"
      onClick={() => { lastTurn.current = null; onHide(); }}
      {...swipeProps}
      aria-label={farm ? "شريط مكاسب عجلة المزرعة" : "شريط مكاسب روليت 77"}
      style={{ width: `min(${Math.min(480, width)}px, calc(100vw - 1rem))`, height: `${height}px`, left: "50%", transform: "translateX(-50%)", animationDuration: `${Math.max(.25, 8 / speed)}s` }}
      className={cn("absolute top-0 z-20 flex items-center justify-center overflow-hidden rounded-xl px-3 text-[12px] font-medium drop-shadow-lg", tick % 2 === 0 ? "animate-banner-pass" : "animate-banner-pass-reverse")}
    >
      {winnerUrl && winnerMime.includes("svga")
        ? <SvgaAssetPlayer src={winnerUrl} className="absolute inset-0 size-full" loops={0} muteAudio contentMode="AspectFit" />
        : winnerUrl && winnerMime.startsWith("video/")
          ? <video src={winnerUrl} autoPlay muted loop playsInline preload="metadata" className="absolute inset-0 size-full object-fill" />
          : winnerUrl ? <img src={winnerUrl} alt="" className="absolute inset-0 size-full object-fill" /> : null}
      {luckyCoinRain && <span className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden="true"><style>{"@keyframes unity-coin-fall{0%{transform:translate3d(0,-18px,0) rotate(0deg);opacity:0}15%{opacity:1}100%{transform:translate3d(0,100px,0) rotate(420deg);opacity:0}}"}</style>{Array.from({ length: 8 }, (_, index) => <span key={index} className="absolute top-0 block" style={{ left: ((index * 37 + 7) % 96) + "%", animation: "unity-coin-fall " + (1.1 + (index % 4) * 0.2) + "s linear " + ((index % 5) * 0.13) + "s infinite" }}><Coin className="size-4 drop-shadow-[0_1px_3px_rgba(0,0,0,.7)]" /></span>)}</span>}
      <span className="relative z-10 grid min-w-0 w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 px-1" dir="rtl">
        <span className="flex min-w-0 items-center gap-1.5">
          <img src={winner.avatar || IMG.avatar} alt="" className="size-8 shrink-0 rounded-full object-cover ring-2 ring-amber-300/80" />
          <span className="min-w-0 truncate text-right text-[12px] font-medium"><UserDisplayName name={winner.name} uid={(winner as any).uid ?? (winner as any).user_id} className="inline text-[12px] font-medium" /><span className="block text-[10px] font-normal text-white/85">الفائز</span></span>
        </span>
        <span className="flex min-w-0 flex-col items-center justify-center gap-0.5 px-2 py-1">
          <span className="inline-flex items-center gap-1 font-semibold text-amber-100" dir="ltr"><Coin className="size-4" />{winner.amount.toLocaleString("en-US")}</span>
          <span className="text-[10px] font-medium text-white">مكسب اللعبة</span>
        </span>
        <span className="flex min-w-0 items-center justify-end gap-1.5">
          {!farm && winner.outcome === "seven" && rouletteSevenImageUrl ? (rouletteSevenImageMime.includes("svga") ? <SvgaAssetPlayer src={rouletteSevenImageUrl} className="size-8 shrink-0" loops={1} muteAudio staticFrame /> : rouletteSevenImageMime.startsWith("video/") ? <video src={rouletteSevenImageUrl} muted playsInline preload="metadata" className="size-8 shrink-0 rounded-md object-contain" /> : <img src={rouletteSevenImageUrl} alt="77" className="size-8 shrink-0 rounded-md object-contain" />) : (farm ? farmGameImageUrl : rouletteGameImageUrl) ? <img src={(farm ? farmGameImageUrl : rouletteGameImageUrl)!} alt={winner.game} className="size-8 shrink-0 rounded-md object-contain ring-1 ring-gold" /> : <Sprite url={IMG.games} cols={4} rows={4} index={winner.icon} className="size-8 shrink-0 rounded-md ring-1 ring-gold" />}
          <span className="min-w-0 truncate text-left text-[12px] font-medium">{winner.game}<span className="block text-[10px] font-normal text-white/85">اللعبة</span>{winChancePercent > 0 ? <span className="block text-[9px] font-medium text-amber-100" dir="ltr">{winChancePercent}% نسبة الفوز</span> : null}</span>
        </span>
      </span>
    </button>
  );
}

export function Room({ roomId, user, authUserId, roomOwnerId, onExitRoom, onMinimize, isMinimized = false, isEntryOverlay = false, onEntryAccepted, onCancelRoomEntry }: { roomId: string; user: RoomIdentity; authUserId: string; roomOwnerId: string; onExitRoom: () => void; onMinimize: () => void; isMinimized?: boolean; isEntryOverlay?: boolean; onEntryAccepted?: () => void; onCancelRoomEntry?: () => void }) {
  setRoomUser(user);
  const navigate = useNavigate();
  // Initialize the room subscription before reading any of its state below.
  const [entryPassword, setEntryPassword] = useState<string | null>(null);
  const [entryPasswordAttempt, setEntryPasswordAttempt] = useState(0);
  const roomSync = useRoomSync(roomId, authUserId, entryPassword, entryPasswordAttempt);
  const submitEntryPassword = (password: string) => {
    setEntryPassword(password);
    setEntryPasswordAttempt((attempt) => attempt + 1);
  };
  useEffect(() => {
    if (isEntryOverlay && roomSync.ready && !roomSync.passwordRequired) onEntryAccepted?.();
  }, [isEntryOverlay, roomSync.ready, roomSync.passwordRequired, onEntryAccepted]);
  const [room, setRoom] = useState(() =>
    setSeatCount(createRoom(user.coins, GUESTS.filter((g) => g.seat !== OFF_MIC).map((g) => g.seat)), ROOM_MODES.find((m) => m.id === DEFAULT_MODE)?.seats ?? 8),
  );
  const [modeId, setModeId] = useState(DEFAULT_MODE);

  useEffect(() => {
    const savedMode = roomSync.room?.mode_id;
    if (!savedMode) return;
    const mode = ROOM_MODES.find((item) => item.id === savedMode);
    if (!mode) return;
    setModeId(mode.id);
    const count = Number(roomSync.room?.seat_count ?? mode.seats);
    setRoom((current) => setSeatCount(current, count));
  }, [roomSync.room?.mode_id, roomSync.room?.seat_count]);
  useEffect(() => {
    if (!roomSync.room) return;
    setInfo((current) => ({ ...current, name: roomSync.room?.name?.trim() || roomSync.room?.title?.trim() || "", isPrivate: roomSync.room?.room_type === "private" }));
  }, [roomSync.room?.room_type, roomSync.room?.name, roomSync.room?.title]);
  const [panel, setPanel] = useState<Panel>(null);
  const [activeGame, setActiveGame] = useState<RoomGameId | null>(null);
  const [seatMenu, setSeatMenu] = useState<number | null>(null);
  const [cardSeat, setCardSeat] = useState<number | null>(null);
  const [selectedCardUser, setSelectedCardUser] = useState<CardUser | null>(null);
  const [inviteCandidate, setInviteCandidate] = useState<{ uid: string; name: string } | null>(null);
  const seenGuestIds = useRef(new Set<string>());
  const [following, setFollowing] = useState<string[]>([]);
  const followRequests = useRef(new Set<string>());
  const [tab, setTab] = useState<Tab>("all");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [info, setInfo] = useState<RoomInfoState>({
    name: "",
    topic: "تعالوا إلى الميكروفون معًا وتحدثوا بحرية",
    notice: "",
    isPrivate: false,
  });
  const [fx, setFx] = useState<EffectFlags>({ entry: false, gift: false, lucky: false });
  const [staticFrames, setStaticFrames] = useState(false);
  const [askPassword, setAskPassword] = useState(false);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const banned = roomSync.banned;
  const [roomKicks, setRoomKicks] = useState<KickedMember[]>([]);
  const [roomLogs, setRoomLogs] = useState<{ id: string; actor_name: string; target_name: string; action_key: string; metadata: Record<string, unknown>; created_at: string }[]>([]);
  const [tag, setTag] = useState(DEFAULT_TAG);
  useEffect(() => {
    if (!roomSync.room) return;
    setTag({
      text: roomSync.room.member_tag_text?.trim() || DEFAULT_TAG.text,
      style: roomSync.room.member_tag_style || DEFAULT_TAG.style,
    });
  }, [roomSync.room?.member_tag_text, roomSync.room?.member_tag_style]);
  const [seatOf, setSeatOf] = useState<Record<string, number | null>>(() => Object.fromEntries(GUESTS.map((g) => [g.uid, g.seat === OFF_MIC ? null : g.seat])));
  const [admins, setAdmins] = useState<string[]>([]);
  const micMuted = roomSync.seats.filter((seat) => seat.seat_status === "muted" && seat.user_id).map((seat) => seat.user_id as string);
  const [kicked, setKicked] = useState<string[]>([]);
  const [muted, setMuted] = useState(false);
  const showHearts = true;
  const [bgId, setBgId] = useState("default");
  const [customBg, setCustomBg] = useState<string | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);
  const [musicStartedAt, setMusicStartedAt] = useState<number | null>(null);
  const [musicStartedBy, setMusicStartedBy] = useState<string | null>(null);
  const musicChannelRef = useRef<any>(null);
  const musicChannelReadyRef = useRef(false);
  const pendingMusicCommandRef = useRef<{ action: "play"; trackId: string; startedAt: number } | { action: "pause" } | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const currentTrack = tracks.find((t) => t.id === playing)?.url;
  const [followed, setFollowed] = useState(false);
  const [roomFollowers, setRoomFollowers] = useState<string[]>([]);
  const seatGiftBaseline = useRef<Record<string, number>>({});
  useEffect(() => {
    if (!roomSync.ready) return;
    const seatedIds = new Set(roomSync.seats.map((seat) => seat.user_id).filter((id): id is string => !!id));
    for (const id of Object.keys(seatGiftBaseline.current)) {
      if (!seatedIds.has(id)) delete seatGiftBaseline.current[id];
    }
    for (const id of seatedIds) {
      if (seatGiftBaseline.current[id] === undefined) seatGiftBaseline.current[id] = roomSync.giftStats.byReceiver[id] ?? 0;
    }
  }, [roomSync.ready, roomSync.seats, roomSync.giftStats.byReceiver]);
  const [seatEmoji, setSeatEmoji] = useState<string | null>(null);
  const [seatEmojiKey, setSeatEmojiKey] = useState(0);
  const [flights, setFlights] = useState<{ id: number; gift: Gift; targets: number[]; fast: boolean; qty: number; recipientAvatars?: { seat: number; name: string; img: string }[] }[]>([]);
  const flightId = useRef(0);
  const pendingGiftFlights = useRef(new Set<number>());
  const finishedGiftFlights = useRef(new Set<number>());
  const [giftStripUrl, setGiftStripUrl] = useState<string | null>(null);
  const [giftStripMime, setGiftStripMime] = useState("");
  const [famousStripUrl, setFamousStripUrl] = useState<string | null>(null);
  const [famousStripMime, setFamousStripMime] = useState("");
  const [giftBarConfig, setGiftBarConfig] = useState<Record<string, unknown>>({});
  const [giftBarSoundUrl, setGiftBarSoundUrl] = useState<string | null>(null);
  const [gameStripUrl, setGameStripUrl] = useState<string | null>(null);
  const [gameStripMime, setGameStripMime] = useState("");
  const [rouletteWinStripUrl, setRouletteWinStripUrl] = useState<string | null>(null);
  const [rouletteWinStripMime, setRouletteWinStripMime] = useState("");
  const [rouletteSevenImageUrl, setRouletteSevenImageUrl] = useState<string | null>(null);
  const [rouletteSevenImageMime, setRouletteSevenImageMime] = useState("");
  const [farmWinStripUrl, setFarmWinStripUrl] = useState<string | null>(null);
  const [farmWinStripMime, setFarmWinStripMime] = useState("");
  const [gamePanelBackgroundUrl, setGamePanelBackgroundUrl] = useState<string | null>(null);
  const [rouletteGameImageUrl, setRouletteGameImageUrl] = useState<string | null>(null);
  const [farmGameImageUrl, setFarmGameImageUrl] = useState<string | null>(null);
  const [gameMenuName, setGameMenuName] = useState("الألعاب المصغرة");
  const [gameMenuEnabled, setGameMenuEnabled] = useState(true);
  const [rouletteGameEnabled, setRouletteGameEnabled] = useState(true);
  const [farmGameEnabled, setFarmGameEnabled] = useState(true);
  const [rouletteGameName, setRouletteGameName] = useState("روليت 77");
  const [farmGameName, setFarmGameName] = useState("عجلة المزرعة");
  const [roomStripUrl, setRoomStripUrl] = useState<string | null>(null);
  const [roomStripMime, setRoomStripMime] = useState("");
  const [gameStripSize, setGameStripSize] = useState({ width: 360, height: 76 });
  const [luckyCoinRain, setLuckyCoinRain] = useState(true);
  const [globalGift, setGlobalGift] = useState<Broadcast[]>([]);
  const giftBroadcastSequence = useRef(0);
  const pendingGiftBroadcastBatches = useRef(new Map<string, { rows: Map<string, any>; expected: number; timer: number | null }>());
  const completedGiftBroadcastBatches = useRef(new Set<string>());
  const [globalWinner, setGlobalWinner] = useState<GameWinner[]>([]);
  const seenGameWinnerIds = useRef(new Set<string>());
  const [seatFrames, setSeatFrames] = useState<Record<string, ProfileCatalogAsset | null>>({});
  const [seatBubbles, setSeatBubbles] = useState<Record<string, ProfileCatalogAsset | null>>({});
  const playedEntryUsers = useRef<Set<string>>(new Set());
  const [inviteSeat, setInviteSeat] = useState<number | null>(null);
  const [cast, setCast] = useState<Broadcast | null>(null);
  const castSequenceRef = useRef(0);
  const castLastTapRef = useRef(0);
  const [combo, setCombo] = useState<{ gift: Gift; qty: number; targets: number[]; recipientIds: string[]; recipientNames: string[]; count: number; msgId: number } | null>(null);
  const comboCountsRef = useRef(new Map<number, number>());
  const [draft, setDraft] = useState("");
  const idRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const mic = useMic(roomId, authUserId, roomSync.ready);
  const [voiceWaveConfig, setVoiceWaveConfig] = useState<Record<string, any>>({});
  const [voiceWaveAssets, setVoiceWaveAssets] = useState<Record<string, { url: string; mime: string }>>({});
  useEffect(() => {
    let active = true;
    const loadVoiceWave = async () => {
      const { data: setting, error } = await (supabase as any).from("app_settings").select("value").eq("key", "voice_wave").maybeSingle();
      if (error) throw error;
      const config = setting?.value && typeof setting.value === "object" ? setting.value as Record<string, any> : {};
      if (!active) return;
      setVoiceWaveConfig(config);
      const byUser = config.by_user && typeof config.by_user === "object" ? config.by_user as Record<string, string> : {};
      const assetIds = [...new Set([String(config.asset_id ?? ""), ...Object.values(byUser).map(String)].filter(Boolean))];
      if (!assetIds.length) { setVoiceWaveAssets({}); return; }
      const { data: assets, error: assetError } = await (supabase as any).from("app_assets")
        .select("id,storage_path,mime_type").in("id", assetIds).eq("is_active", true);
      if (assetError) throw assetError;
      const entries = await Promise.all((assets ?? []).map(async (asset: { id: string; storage_path: string; mime_type: string | null }) => {
        if (!asset.storage_path) return null;
        const { data: signed, error: signedError } = await supabase.storage.from("app-assets").createSignedUrl(asset.storage_path, 3600);
        if (signedError) throw signedError;
        return [asset.id, { url: signed.signedUrl, mime: String(asset.mime_type ?? "") }] as const;
      }));
      if (active) setVoiceWaveAssets(Object.fromEntries(entries.filter((entry): entry is NonNullable<typeof entry> => !!entry)));
    };
    void loadVoiceWave().catch(error => console.warn("[voice-wave] Settings unavailable", error));
    const channel = supabase.channel("room-voice-wave-settings")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings", filter: "key=eq.voice_wave" }, () => { void loadVoiceWave().catch(error => console.warn("[voice-wave] Refresh failed", error)); })
      .subscribe();
    return () => { active = false; void supabase.removeChannel(channel); };
  }, [roomId]);
  const waveFor = (speakerId: string, publicId?: string, specialId?: string) => {
    const byUser = voiceWaveConfig.by_user && typeof voiceWaveConfig.by_user === "object" ? voiceWaveConfig.by_user as Record<string, string> : {};
    // The admin picker accepts both the public numeric UID and special ID;
    // the voice layer identifies users by auth UUID. Resolve all three forms.
    const selectedAssetId = String(byUser[speakerId] || (publicId ? byUser[publicId] : "") || (specialId ? byUser[specialId] : "") || voiceWaveConfig.asset_id || "");
    const asset = voiceWaveAssets[selectedAssetId];
    return asset ? {
      ...asset,
      width: Math.max(20, Math.min(96, Number(voiceWaveConfig.width) || 34)),
      size: Math.max(.45, Math.min(2, Number(voiceWaveConfig.size) || .82)),
      speed: Math.max(.25, Math.min(3, Number(voiceWaveConfig.speed) || 1)),
    } : null;
  };
  const removedExitHandled = useRef(false);
  useEffect(() => {
    if (!roomSync.removedFromRoom || removedExitHandled.current) return;
    removedExitHandled.current = true;
    toast.error("تم إخراجك من الغرفة بواسطة الإدارة");
    mic.stop();
    onExitRoom();
  }, [roomSync.removedFromRoom, onExitRoom]);
  const [catalogGifts, setCatalogGifts] = useState<Gift[]>([]);
  const [roomEmojis, setRoomEmojis] = useState<import("@/lib/rooms-data").RoomEmojiAsset[]>([]);
  useEffect(() => {
    let active = true;
    void fetchRoomEmojis().then((items) => { if (active) setRoomEmojis(items); })
      .catch((error) => console.warn("Room emoji library unavailable", error));
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!roomSync.ready) return;
    let active = true;
    const loadTracks = async () => {
      const { data, error } = await (supabase as any).from("room_music_tracks")
        .select("id,uploader_id,name,public_url,storage_path")
        .eq("room_id", roomId)
        .order("created_at", { ascending: true });
      if (!active) return;
      if (error) {
        console.warn("Room music load failed", error.message);
        toast.error("تعذر تحميل قائمة موسيقى الغرفة");
        return;
      }
      const rows: Track[] = (data ?? []).map((row: any) => ({
        id: row.id,
        uploaderId: row.uploader_id,
        storagePath: row.storage_path,
        name: row.name,
        url: row.public_url || supabase.storage.from("sada-app-assets").getPublicUrl(row.storage_path).data.publicUrl,
      }));
      setTracks(rows);
      setPlaying((current) => current && rows.some((track) => track.id === current) ? current : null);
    };
    void loadTracks();
    // Realtime keeps the playlist current without downloading the full list
    // every five seconds. A slower safety refresh covers transient disconnects.
    const channel = supabase.channel(`room-music-tracks:${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "room_music_tracks", filter: `room_id=eq.${roomId}` }, () => {
        void loadTracks();
      })
      .subscribe();
    const interval = window.setInterval(() => void loadTracks(), 30000);
    const onFocus = () => void loadTracks();
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      void supabase.removeChannel(channel);
    };
  }, [roomId, roomSync.ready]);

  // Synchronize one room-wide music timeline. Each listener plays the same
  // uploaded room track locally; microphone mute does not affect this player.
  useEffect(() => {
    if (!roomSync.ready) return;
    const channel = supabase.channel(`room-music:${roomId}`);
    musicChannelRef.current = channel;
    channel.on("broadcast", { event: "music-control" }, ({ payload }: { payload: { action?: string; trackId?: string; startedAt?: number; startedById?: string } }) => {
      if (payload.action === "play" && payload.trackId) {
        setPlaying(payload.trackId);
        setMusicStartedAt(Number(payload.startedAt) || Date.now());
        setMusicStartedBy(payload.startedById || null);
      } else if (payload.action === "pause") {
        setPlaying(null);
        setMusicStartedAt(null);
        setMusicStartedBy(null);
      }
    }).subscribe((status: string) => {
      if (status !== "SUBSCRIBED") return;
      musicChannelReadyRef.current = true;
      const pending = pendingMusicCommandRef.current;
      if (pending) {
        pendingMusicCommandRef.current = null;
        void channel.send({ type: "broadcast", event: "music-control", payload: pending });
      }
    });
    return () => {
      musicChannelReadyRef.current = false;
      pendingMusicCommandRef.current = null;
      if (musicChannelRef.current === channel) musicChannelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [roomId, roomSync.ready]);

  const toggleRoomTrack = (id: string) => {
    if (playing === id) {
      setPlaying(null);
      setMusicStartedAt(null);
      setMusicStartedBy(null);
      const command = { action: "pause" as const };
      if (musicChannelReadyRef.current) void musicChannelRef.current?.send({ type: "broadcast", event: "music-control", payload: command });
      else pendingMusicCommandRef.current = command;
      return;
    }
    const startedAt = Date.now();
    setPlaying(id);
    setMusicStartedAt(startedAt);
    setMusicStartedBy(authUserId);
    const command = { action: "play" as const, trackId: id, startedAt, startedById: authUserId };
    if (musicChannelReadyRef.current) void musicChannelRef.current?.send({ type: "broadcast", event: "music-control", payload: command });
    else pendingMusicCommandRef.current = command;
  };

  useEffect(() => {
    let active = true;
    void supabase.from("room_follows").select("room_id").eq("user_id", authUserId).eq("room_id", roomId).maybeSingle()
      .then(({ data, error }) => {
        if (error) throw error;
        if (active) setFollowed(!!data);
      })
      .catch((error) => console.warn("Room follow state unavailable", error));
    return () => { active = false; };
  }, [authUserId, roomId]);

  // The follow table intentionally exposes only each user's own rows through RLS.
  // This room-scoped RPC returns follower IDs only to authenticated room viewers.
  useEffect(() => {
    let active = true;
    if (panel !== "info" || !roomSync.ready) return () => { active = false; };
    void (supabase as any).rpc("get_room_following_user_ids", { p_room_id: roomId })
      .then(({ data, error }: { data: { user_id: string }[] | null; error: { message: string } | null }) => {
        if (error) throw error;
        if (active) setRoomFollowers((data ?? []).map((row) => row.user_id).filter(Boolean));
      })
      .catch((error: unknown) => {
        console.warn("Room follower indicators unavailable", error);
        if (active) setRoomFollowers([]);
      });
    return () => { active = false; };
  }, [panel, roomId, roomSync.ready]);

  const toggleRoomFollow = async () => {
    const next = !followed;
    try {
      if (next) {
        const { error } = await supabase.from("room_follows").upsert({ user_id: authUserId, room_id: roomId }, { onConflict: "user_id,room_id", ignoreDuplicates: true });
        if (error) throw error;
      } else {
        const { error } = await supabase.from("room_follows").delete().eq("user_id", authUserId).eq("room_id", roomId);
        if (error) throw error;
      }
      setFollowed(next);
      toast(next ? "تمت متابعة الغرفة" : "تم إلغاء متابعة الغرفة");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تحديث متابعة الغرفة");
    }
  };

  useEffect(() => {
    let active = true;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const watchedAssetIds = new Set<string>();
    const watchedAssetKeys = new Set<string>();
    const scheduleSettingsRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        void loadRoomDisplaySettings().catch(error => console.warn("Room display settings refresh failed", error));
      }, 300);
    };
    const loadRoomDisplaySettings = async () => {
      const [gamesResult, rouletteResult, farmResult, barsResult] = await Promise.all([
        (supabase as any).from("app_settings").select("value").eq("key", "room_games").maybeSingle(),
        (supabase as any).from("app_settings").select("value").eq("key", "roulette_game").maybeSingle(),
        (supabase as any).from("app_settings").select("value").eq("key", "farm_wheel_game").maybeSingle(),
        (supabase as any).from("app_settings").select("value").eq("key", "room_gift_bars").maybeSingle(),
      ]);
      if (!active) return;
      const rouletteSettings = (rouletteResult.data?.value ?? {}) as Record<string, unknown>;
      const farmSettings = (farmResult.data?.value ?? {}) as Record<string, unknown>;
      watchedAssetIds.clear();
      watchedAssetKeys.clear();
      for (const config of [gamesResult.data?.value, rouletteSettings, farmSettings, barsResult.data?.value]) {
        if (!config || typeof config !== "object") continue;
        for (const [key, value] of Object.entries(config as Record<string, unknown>)) {
          if (typeof value !== "string" || !value) continue;
          if (key.endsWith("_asset_id")) watchedAssetIds.add(value);
          if (key.endsWith("_asset_key")) watchedAssetKeys.add(value);
        }
      }
      if (!gamesResult.error && gamesResult.data?.value) {
        const value = gamesResult.data.value as Record<string, unknown>;
        setGameStripSize({
          width: Math.max(160, Math.min(420, Number(value.strip_width_px) || 360)),
          height: Math.max(36, Math.min(180, Number(value.strip_height_px) || 76)),
        });
        setGameMenuName(typeof value.name === "string" && value.name.trim() ? value.name.trim() : "الألعاب المصغرة");
        const rouletteEnabled = !rouletteResult.error && rouletteSettings.enabled !== false;
        const farmEnabled = !farmResult.error && farmSettings.enabled !== false;
        setRouletteGameEnabled(rouletteEnabled);
        setFarmGameEnabled(farmEnabled);
        setRouletteGameName(typeof rouletteSettings.name === "string" && rouletteSettings.name.trim() ? rouletteSettings.name.trim() : "روليت 77");
        setFarmGameName(typeof farmSettings.name === "string" && farmSettings.name.trim() ? farmSettings.name.trim() : "عجلة المزرعة");
        setGameMenuEnabled(value.enabled !== false && (rouletteEnabled || farmEnabled));
        const signImage = async (assetId: unknown) => {
          if (typeof assetId !== "string" || !assetId) return null;
          const { data: asset, error: assetError } = await (supabase as any).from("app_assets")
            .select("storage_path,path,mime_type,mime").eq("id", assetId).eq("is_active", true).maybeSingle();
          const storagePath = asset?.storage_path || asset?.path;
          const mime = String(asset?.mime_type || asset?.mime || "").toLowerCase();
          if (assetError || !storagePath || !mime.startsWith("image/")) return null;
          const { data: signed, error: signedError } = await supabase.storage.from("app-assets").createSignedUrl(storagePath, 86400);
          return signedError ? null : signed?.signedUrl ?? null;
        };
        const signGameAsset = async (assetId: unknown) => {
          if (typeof assetId !== "string" || !assetId) return { url: null as string | null, mime: "" };
          const { data: asset, error: assetError } = await (supabase as any).from("app_assets")
            .select("storage_path,path,mime_type,mime").eq("id", assetId).eq("is_active", true).maybeSingle();
          const storagePath = asset?.storage_path || asset?.path;
          const mime = String(asset?.mime_type || asset?.mime || "").toLowerCase();
          const supported = mime.startsWith("image/") || mime.startsWith("video/") || mime.includes("svga");
          if (assetError || !storagePath || !supported) return { url: null, mime: "" };
          const { data: signed, error: signedError } = await supabase.storage.from("app-assets").createSignedUrl(storagePath, 86400);
          return signedError || !signed?.signedUrl ? { url: null, mime: "" } : { url: signed.signedUrl, mime };
        };
        // Game artwork and the special 77 winning artwork are both selected in the existing admin settings.
        const rouletteImageId = value.roulette_image_asset_id ?? value.image_asset_id;
        const farmImageId = farmSettings.image_asset_id ?? value.farm_image_asset_id;
        const [panelBackground, rouletteImage, farmImage, sevenWinAsset] = await Promise.all([
          signImage(value.background_asset_id),
          signImage(rouletteImageId),
          signImage(farmImageId),
          signGameAsset(rouletteSettings.seven_win_asset_id),
        ]);
        if (active) {
          setGamePanelBackgroundUrl(panelBackground);
          setRouletteGameImageUrl(rouletteImage);
          setFarmGameImageUrl(farmImage);
          setRouletteSevenImageUrl(sevenWinAsset.url);
          setRouletteSevenImageMime(sevenWinAsset.mime);
        }
        const selectedAssetId = typeof value.game_strip_asset_id === "string" ? value.game_strip_asset_id : "";
        if (selectedAssetId) {
          const { data: asset, error: assetError } = await (supabase as any).from("app_assets")
            .select("storage_path,path,mime_type,mime").eq("id", selectedAssetId).eq("is_active", true).maybeSingle();
          const assetPath = asset?.storage_path || asset?.path;
          const mime = String(asset?.mime_type || asset?.mime || "").toLowerCase();
          const supported = mime.startsWith("image/") || mime.startsWith("video/") || mime.includes("svga");
          if (!assetError && supported && assetPath) {
            const { data: signed, error: signedError } = await supabase.storage.from("app-assets").createSignedUrl(assetPath, 86400);
            if (!signedError && signed?.signedUrl && active) { setGameStripUrl(signed.signedUrl); setGameStripMime(mime); }
            else if (active) { setGameStripUrl(null); setGameStripMime(""); }
          } else if (active) { setGameStripUrl(null); setGameStripMime(""); }
        } else if (active) { setGameStripUrl(null); setGameStripMime(""); }
      }
      if (!barsResult.error && barsResult.data?.value) {
        const value = barsResult.data.value as Record<string, unknown>;
        setGiftBarConfig({ ...value, roulette_game_chances: rouletteSettings, farm_wheel_game_chances: farmSettings });
        const soundKey = typeof value.lucky_bar_sound_asset_key === "string" ? value.lucky_bar_sound_asset_key : "";
        if (soundKey) {
          const { data: soundAsset, error: soundError } = await (supabase as any).from("app_assets")
            .select("storage_path,mime_type").eq("asset_key", soundKey).eq("is_active", true).maybeSingle();
          if (!soundError && soundAsset?.storage_path && String(soundAsset.mime_type ?? "").toLowerCase().startsWith("audio/")) {
            const { data: sound, error: soundUrlError } = await supabase.storage.from("app-assets").createSignedUrl(soundAsset.storage_path, 3600);
            if (!soundUrlError && active) setGiftBarSoundUrl(sound?.signedUrl ?? null);
          } else if (active) setGiftBarSoundUrl(null);
        } else {
          setGiftBarSoundUrl(null);
        }
        const signBar = async (assetId: unknown) => {
          if (typeof assetId !== "string" || !assetId) return null;
          const { data: asset, error } = await (supabase as any).from("app_assets")
            .select("storage_path,path,mime_type,mime").eq("id", assetId).eq("is_active", true).maybeSingle();
          const assetPath = asset?.storage_path || asset?.path;
          if (error || !assetPath) return null;
          const mime = String(asset.mime_type || asset.mime || "").toLowerCase();
          if (!mime.startsWith("image/") && !mime.startsWith("video/") && !mime.includes("svga")) return null;
          const { data: signed, error: signedError } = await supabase.storage.from("app-assets").createSignedUrl(assetPath, 86400);
          return signedError || !signed?.signedUrl ? null : { url: signed.signedUrl, mime };
        };
        const [luckyBar, luxuryBar, famousBar, rouletteWinBar, farmWinBar, rouletteSeven] = await Promise.all([
          signBar(value.lucky_bar_asset_id),
          signBar(value.luxury_bar_asset_id),
          signBar(value.famous_bar_asset_id),
          signBar(value.roulette_win_bar_asset_id),
          signBar(value.farm_wheel_win_bar_asset_id),
          signBar(rouletteSettings.seven_win_asset_id),
        ]);
        if (!active) return;
        setGiftStripUrl(luckyBar?.url ?? null);
        setGiftStripMime(luckyBar?.mime ?? "");
        setRoomStripUrl(luxuryBar?.url ?? null);
        setRoomStripMime(luxuryBar?.mime ?? "");
        setFamousStripUrl(famousBar?.url ?? null);
        setFamousStripMime(famousBar?.mime ?? "");
        setRouletteWinStripUrl(rouletteWinBar?.url ?? null);
        setRouletteWinStripMime(rouletteWinBar?.mime ?? "");
        setRouletteSevenImageUrl(rouletteSeven?.url ?? null);
        setRouletteSevenImageMime(rouletteSeven?.mime ?? "");
        setFarmWinStripUrl(farmWinBar?.url ?? null);
        setFarmWinStripMime(farmWinBar?.mime ?? "");
        setLuckyCoinRain(value.lucky_coin_rain !== false && value.lucky_enabled !== false);
      }
    };
    void loadRoomDisplaySettings().catch(error => console.warn("Room display settings unavailable", error));
    const relevantSettings = new Set(["room_games", "roulette_game", "farm_wheel_game", "room_gift_bars"]);
    const channel = supabase.channel("room-display-settings")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, (payload: any) => {
        const row = payload.new as Record<string, unknown> | undefined;
        const previous = payload.old as Record<string, unknown> | undefined;
        const key = String(row?.key ?? previous?.key ?? "");
        if (relevantSettings.has(key)) scheduleSettingsRefresh();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, (payload: any) => {
        const row = payload.new as Record<string, unknown> | undefined;
        const previous = payload.old as Record<string, unknown> | undefined;
        const id = String(row?.id ?? previous?.id ?? "");
        const assetKey = String(row?.asset_key ?? previous?.asset_key ?? "");
        if ((id && watchedAssetIds.has(id)) || (assetKey && watchedAssetKeys.has(assetKey))) scheduleSettingsRefresh();
      })
      .subscribe();
    return () => {
      active = false;
      if (refreshTimer) clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, []);
  const [entryEffect, setEntryEffect] = useState<{ guest: Guest; src: string | null; levelSources: string[]; levelIndex: number; normalEntry: ProfileCatalogAsset | null; normalDone: boolean; levelDone: boolean } | null>(null);
  const finishEntryLayer = useCallback((uid: string, layer: "normal" | "level") => {
    setEntryEffect((current) => {
      if (!current || current.guest.uid !== uid) return current;
      if (layer === "level" && current.levelIndex + 1 < current.levelSources.length) {
        const nextIndex = current.levelIndex + 1;
        const nextSrc = current.levelSources[nextIndex];
        if (nextSrc) return { ...current, levelIndex: nextIndex, src: nextSrc };
      }
      const next = layer === "normal" ? { ...current, normalDone: true } : { ...current, levelDone: true };
      return next.normalDone && next.levelDone ? null : next;
    });
  }, []);
  const previousRoomMemberIds = useRef<Set<string> | null>(null);
  const seenGiftEvents = useRef<{ initialized: boolean; ids: Set<string> }>({ initialized: false, ids: new Set() });
  const pendingIncomingGiftBatches = useRef(new Map<string, { gift: Gift; targets: Set<number>; recipients: Map<number, Recipient>; senderAvatar: string; senderName: string; quantity: number; expected: number; timer: number | null }>());
  const completedIncomingGiftBatches = useRef(new Set<string>());
  useEffect(() => () => { for (const batch of pendingIncomingGiftBatches.current.values()) if (batch.timer !== null) window.clearTimeout(batch.timer); pendingIncomingGiftBatches.current.clear(); }, []);

  useEffect(() => {
    if (!catalogGifts.length) return;
    let active = true;
    const db = supabase as any;
    const seenGiftBroadcastRowIds = new Set<string>();
    const resolveGiftBroadcast = async (rows: any[]) => {
      const validRows = rows.filter((row) => {
        const id = String(row?.id ?? "");
        if (!id || seenGiftBroadcastRowIds.has(id) || String(row?.room_id ?? "") !== roomId || row.is_refunded) return false;
        seenGiftBroadcastRowIds.add(id);
        return true;
      });
      const firstRow = validRows[0];
      if (!firstRow) return;
      const gift = catalogGifts.find((item) => item.catalogId === firstRow.catalog_id);
      if (!gift) return;
      const receiverIds = [...new Set(validRows.map((row) => String(row.receiver_id ?? "")).filter(Boolean))];
      const ids = [...new Set([firstRow.sender_id, ...receiverIds].filter(Boolean))];
      const [peopleResult, roomResult] = await Promise.all([
        db.from("profiles").select("id,display_name,name,avatar_url,avatar,level").in("id", ids),
        db.from("rooms").select("id,name").eq("id", roomId).maybeSingle(),
      ]);
      if (peopleResult.error || roomResult.error) throw peopleResult.error ?? roomResult.error;
      if (!active) return;
      const people = new Map((peopleResult.data ?? []).map((person: any) => [person.id, person]));
      const sender: any = people.get(firstRow.sender_id);
      const receivers = receiverIds.map((id) => people.get(id)).filter(Boolean) as any[];
      const receiverNames = receivers.map((person) => String(person.display_name ?? person.name ?? "مستخدم"));
      const firstReceiver: any = receivers[0];
      const nextGift: Broadcast = {
        id: (Date.now() * 1000) + (++giftBroadcastSequence.current % 1000),
        from: sender?.display_name ?? sender?.name ?? "مستخدم",
        img: sender?.avatar_url ?? sender?.avatar ?? IMG.avatar,
        fromId: String(sender?.id ?? firstRow.sender_id ?? ""),
        fromLevel: Number(sender?.level ?? 0),
        to: receiverNames.length <= 1 ? (receiverNames[0] ?? "مستخدم") : receiverNames.length === 2 ? receiverNames.join(" و") : receiverNames[0] + " وآخرون",
        toImg: firstReceiver?.avatar_url ?? firstReceiver?.avatar ?? IMG.avatar,
        toId: String(firstReceiver?.id ?? receiverIds[0] ?? ""),
        toLevel: Number(firstReceiver?.level ?? 0),
        recipientIds: receiverIds,
        gift,
        qty: Math.max(1, ...validRows.map((row) => Number(row.quantity ?? 1))),
        room: roomResult.data?.name ?? "غرفة",
        total: validRows.reduce((sum, row) => sum + Math.max(0, Number(row.total_price ?? 0)), 0),
        lucky: validRows.some((row) => Number(row.lucky_win ?? 0) > 0),
        category: giftBoxTabForGift(gift),
        luckyMultiplier: Math.max(0, ...validRows.map((row) => Number(row.lucky_multiplier ?? 0))),
        luckyWin: validRows.reduce((sum, row) => sum + Math.max(0, Number(row.lucky_win ?? 0)), 0),
        sourceRoomId: roomId,
      };
      setGlobalGift((current) => {
        const previous = current[0];
        const sameRecipients = previous?.recipientIds?.length === receiverIds.length
          && receiverIds.every((id) => previous.recipientIds?.includes(id));
        const sameCombo = !!previous
          && previous.fromId === nextGift.fromId
          && previous.gift.catalogId === nextGift.gift.catalogId
          && sameRecipients
          && Date.now() - Math.floor(previous.id / 1000) <= COMBO_SECONDS * 1000;
        return [{
          ...nextGift,
          qty: sameCombo ? previous.qty + nextGift.qty : nextGift.qty,
          total: sameCombo ? previous.total + nextGift.total : nextGift.total,
        }];
      });
    };
    const resolveGameWinner = async (row: any, game: string, icon: number) => {
      const eventId = String(row?.id ?? "");
      if (!row || !eventId || !active || seenGameWinnerIds.current.has(eventId)) return;
      seenGameWinnerIds.current.add(eventId);
      let winnerName = String(row.user_name ?? "").trim();
      let winnerAvatar = String(row.avatar_url ?? "").trim();
      const winnerId = String(row.user_id ?? "");
      if (winnerId) {
        // The live profile is authoritative; event payloads can contain an old
        // display name or avatar captured when the game session started.
        const { data: person } = await db.from("profiles")
          .select("display_name,name,avatar_url,avatar")
          .eq("id", winnerId)
          .maybeSingle();
        if (!active) return;
        winnerName = String(person?.display_name ?? person?.name ?? winnerName).trim();
        winnerAvatar = String(person?.avatar_url ?? person?.avatar ?? winnerAvatar).trim();
      }
      const nextWinner: GameWinner = {
        id: String(row.id),
        name: winnerName || "مستخدم",
        avatar: winnerAvatar || IMG.avatar,
        amount: Number(row.payout ?? 0),
        game,
        icon,
        outcome: String(row.outcome ?? ""),
      };
      // One visible game strip at a time; the newest result replaces the previous one.
      setGlobalWinner([nextWinner]);
    };
    const channel = supabase.channel(`room-global-banners-${roomId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "room_gift_events", filter: `room_id=eq.${roomId}` }, (payload) => {
        const row = payload.new as any;
        if (String(row?.room_id ?? "") !== roomId) return;
        const batchId = String(row?.metadata?.batch_id ?? "");
        const expected = Math.max(1, Number(row?.metadata?.batch_total ?? 1) || 1);
        if (!batchId || expected <= 1) {
          void resolveGiftBroadcast([row]).catch((error) => console.warn("Global gift banner unavailable", error));
          return;
        }
        if (completedGiftBroadcastBatches.current.has(batchId)) return;
        let batch = pendingGiftBroadcastBatches.current.get(batchId);
        if (!batch) {
          batch = { rows: new Map<string, any>(), expected, timer: null };
          pendingGiftBroadcastBatches.current.set(batchId, batch);
        }
        if (row?.id) batch.rows.set(String(row.id), row);
        const finish = () => {
          const pending = pendingGiftBroadcastBatches.current.get(batchId);
          if (!pending) return;
          pendingGiftBroadcastBatches.current.delete(batchId);
          if (pending.timer !== null) window.clearTimeout(pending.timer);
          completedGiftBroadcastBatches.current.add(batchId);
          if (completedGiftBroadcastBatches.current.size > 200) {
            const oldest = completedGiftBroadcastBatches.current.values().next().value;
            if (oldest) completedGiftBroadcastBatches.current.delete(oldest);
          }
          void resolveGiftBroadcast([...pending.rows.values()]).catch((error) => console.warn("Global gift banner unavailable", error));
        };
        if (batch.rows.size >= batch.expected) finish();
        else if (batch.timer === null) batch.timer = window.setTimeout(finish, 450);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "roulette_win_events" }, (payload) => resolveGameWinner(payload.new, "روليت 77", 0))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "farm_wheel_win_events" }, (payload) => resolveGameWinner(payload.new, "عجلة المزرعة", 5))
      .subscribe();
    return () => {
      active = false;
      for (const batch of pendingGiftBroadcastBatches.current.values()) if (batch.timer !== null) window.clearTimeout(batch.timer);
      pendingGiftBroadcastBatches.current.clear();
      void supabase.removeChannel(channel);
    };
  }, [catalogGifts, roomId]);



  useEffect(() => {
    let active = true;
    const db = supabase as any;
    const loadCatalog = async () => {
      const { data: catalog, error } = await db.from("app_catalog")
        .select("id,name,price,asset_id,metadata,duration_ms")
        .eq("kind", "gift")
        .eq("enabled", true)
        .or(`publish_until.is.null,publish_until.gt.${new Date().toISOString()}`)
        .order("position", { ascending: true })
        .limit(100);
      if (error) throw error;
      const assetIds = (catalog ?? []).map((item: any) => item.asset_id).filter(Boolean);
      if (!assetIds.length) {
        if (active) setCatalogGifts([]);
        return;
      }
      const { data: assets, error: assetsError } = await db.from("app_assets")
        .select("id,storage_path,mime_type")
        .eq("is_active", true)
        .in("id", assetIds);
      if (assetsError) throw assetsError;
      const paths = (assets ?? []).map((asset: any) => asset.storage_path).filter(Boolean);
      const signed = paths.length ? await supabase.storage.from("app-assets").createSignedUrls(paths, 604800) : { data: [], error: null };
      if (signed.error) throw signed.error;
      const urls = new Map((signed.data ?? []).map((entry: any) => [entry.path, entry.signedUrl]));
      const byId = new Map((assets ?? []).map((asset: any) => [asset.id, asset]));
      const next = (catalog ?? []).flatMap((item: any) => {
        const asset: any = byId.get(item.asset_id);
        const imageUrl = asset ? urls.get(asset.storage_path) : null;
        if (!asset || !imageUrl || !String(asset.mime_type ?? "").toLowerCase().includes("svga")) return [];
        return [{
          id: item.id,
          catalogId: item.id,
          name: item.name,
          price: Number(item.price ?? 0),
          imageUrl,
          mediaType: asset.mime_type ?? "",
          catalogType: String(item.metadata?.type ?? ""),
          bannerStyle: String(item.metadata?.banner_style ?? ""),
          luckyPercent: Math.max(0, Math.min(100, Number(item.metadata?.lucky_percent ?? item.metadata?.luck_percent ?? item.metadata?.chance_percent ?? 0) || 0)),
          durationMs: Math.max(1000, Math.min(60000, Number(item.duration_ms ?? item.metadata?.duration_ms ?? 2000) || 2000)),
          displayScale: Number(item.metadata?.display_scale ?? 1),
        }];
      });
      if (active) setCatalogGifts(next);
    };
    void loadCatalog().catch((error) => { if (active) toast.error(error instanceof Error ? error.message : "تعذر تحميل الهدايا"); });
    const channel = supabase.channel("live-gift-catalog")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_catalog" }, () => { void loadCatalog().catch(() => undefined); })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, () => { void loadCatalog().catch(() => undefined); })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, []);
  useEffect(() => {
    if (!roomSync.ready) return;
    const currentIds = new Set(roomSync.guests.map((guest) => guest.uid));
    const previousIds = previousRoomMemberIds.current;
    const selfGuest = roomSync.guests.find((guest) => guest.uid === authUserId);

    // "ready" becomes true before the first full roster query has completed.
    // Do not treat that hydration snapshot as a series of fresh joins: doing so
    // replays an old member's entrance to somebody who has just arrived.
    if (!previousIds) {
      if (!selfGuest) return;
      previousRoomMemberIds.current = currentIds;
      const entering = selfGuest;
      if (playedEntryUsers.current.has(entering.uid)) return;
      playedEntryUsers.current.add(entering.uid);
      let active = true;
      let completed = false;
      void Promise.all([fetchLevelEntrance(entering.uid), fetchEntries(entering.uid)]).then(([selected, entries]) => {
        if (!active) return;
        const normalEntry = entries.find((asset) => !!asset.url) ?? null;
        const levelSources = selected.assetNames.map((assetName) => levelAsset(assetName));
        const src = levelSources[0] ?? null;
        if (!normalEntry && levelSources.length === 0) { playedEntryUsers.current.delete(entering.uid); return; }
        completed = true;
        setEntryEffect({
          guest: { ...entering, name: String(entering.name ?? "").trim() || "مستخدم" },
          src, levelSources, levelIndex: 0, normalEntry, normalDone: !normalEntry, levelDone: !src,
        });
      }).catch((error) => {
        playedEntryUsers.current.delete(entering.uid);
        console.warn("[room-entry] Could not load the user's entrance animation and level strip", error);
      });
      return () => {
        active = false;
        if (!completed) playedEntryUsers.current.delete(entering.uid);
      };
    }

    previousRoomMemberIds.current = currentIds;
    const entering = roomSync.guests.filter((guest) => guest.uid !== authUserId && !previousIds.has(guest.uid)).at(-1);
    if (!entering || playedEntryUsers.current.has(entering.uid)) return;
    playedEntryUsers.current.add(entering.uid);
    let active = true;
    let completed = false;
    void Promise.all([fetchLevelEntrance(entering.uid), fetchEntries(entering.uid)]).then(([selected, entries]) => {
      if (!active) return;
      const normalEntry = entries.find((asset) => !!asset.url) ?? null;
      const levelSources = selected.assetNames.map((assetName) => levelAsset(assetName));
        const src = levelSources[0] ?? null;
      if (!normalEntry && levelSources.length === 0) { playedEntryUsers.current.delete(entering.uid); return; }
      completed = true;
      setEntryEffect({
        guest: { ...entering, name: String(entering.name ?? "").trim() || "مستخدم" },
        src, levelSources, levelIndex: 0, normalEntry, normalDone: !normalEntry, levelDone: !src,
      });
    }).catch((error) => {
      playedEntryUsers.current.delete(entering.uid);
      console.warn("[room-entry] Could not load the user's entrance animation and level strip", error);
    });
    return () => {
      active = false;
      if (!completed) playedEntryUsers.current.delete(entering.uid);
    };
  }, [roomSync.ready, roomSync.guests, authUserId, user.name, user.avatarUrl, user.wealth, user.city, user.gifts, user.fans]);

  const frameUsersKey = [...new Set(roomSync.seats.map((seat) => seat.user_id).filter((id): id is string => !!id))].sort().join("|");
  useEffect(() => {
    if (!frameUsersKey) return;
    let active = true;
    const ids = frameUsersKey.split("|");
    void Promise.all(ids.map(async (id) => {
      try { return [id, await fetchFrame(id)] as const; }
      catch (error) { console.warn("[room-frame] Could not load avatar frame", error); return [id, null] as const; }
    })).then((entries) => {
      if (active) setSeatFrames(Object.fromEntries(entries));
    });
    return () => { active = false; };
  }, [frameUsersKey]);

  useEffect(() => {
    if (!frameUsersKey) return;
    const ids = new Set(frameUsersKey.split("|"));
    let active = true;
    const refreshUserFrame = (id: string) => {
      if (!ids.has(id)) return;
      void fetchFrame(id).then((asset) => {
        if (active) setSeatFrames((current) => ({ ...current, [id]: asset }));
      }).catch((error) => console.warn("[room-frame] Could not refresh avatar frame", error));
    };
    const refreshAllFrames = () => {
      for (const id of ids) refreshUserFrame(id);
    };
    const channel = supabase.channel("room-equipped-frames:" + roomId)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_items" }, (payload) => {
        const row = (payload.new ?? payload.old) as { user_id?: string };
        if (row?.user_id) refreshUserFrame(row.user_id);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_catalog" }, refreshAllFrames)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, refreshAllFrames)
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [frameUsersKey, roomId]);

  useEffect(() => {
    if (!frameUsersKey) return;
    let active = true;
    const ids = frameUsersKey.split("|");
    const refreshBubble = (id: string) => {
      if (!ids.includes(id)) return;
      void fetchBubble(id).then((asset) => {
        if (active) setSeatBubbles((current) => ({ ...current, [id]: asset }));
      }).catch((error) => console.warn("[room-bubble] Could not load chat bubble", error));
    };
    void Promise.all(ids.map(async (id) => [id, await fetchBubble(id).catch(() => null)] as const))
      .then((entries) => { if (active) setSeatBubbles(Object.fromEntries(entries)); });
    const channel = supabase.channel("room-equipped-bubbles:" + roomId)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_items" }, (payload) => {
        const row = (payload.new ?? payload.old) as { user_id?: string };
        if (row?.user_id) refreshBubble(row.user_id);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_catalog" }, () => ids.forEach(refreshBubble))
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, () => ids.forEach(refreshBubble))
      .subscribe();
    return () => { active = false; void supabase.removeChannel(channel); };
  }, [frameUsersKey, roomId]);

  // Enforce the authoritative server seat state on this client. If the owner
  // removes or mutes this user, stop the physical Agora publisher as soon as
  // the room_seats realtime update is reconciled.
  useEffect(() => {
    if (!roomSync.ready) return;
    const mySeat = roomSync.seats.find((seat) => seat.user_id === authUserId);
    if (!mySeat || !mySeat.mic_enabled || mySeat.seat_status === "muted") {
      mic.stop();
      setRoom((current) => current.micOn ? setMic(current, false) : current);
      void mic.refreshRole().catch((error) => console.warn("[Agora] subscriber role refresh after seat restriction failed", error));
    }
  }, [roomSync.ready, roomSync.seats, authUserId, mic.stop, mic.refreshRole]);

  useEffect(() => {
    if (!roomSync.ready) return;
    const mapped = roomSync.seats.map((row) => ({ no: row.seat_number + 1, occupied: !!row.user_id, locked: row.seat_status === "locked", hearts: 0 }));
    const mine = roomSync.seats.find((row) => row.user_id === authUserId);
    setRoom((current) => {
      // The room pattern is authoritative: never keep stale seats beyond its configured count.
      const count = Math.max(1, Number(roomSync.room?.seat_count ?? ROOM_MODES.find((item) => item.id === roomSync.room?.mode_id)?.seats ?? current.seats.length));
      const seats = Array.from({ length: count }, (_, index) =>
        mapped.find((seat) => seat.no === index + 1) ?? {
          no: index + 1,
          occupied: false,
          locked: false,
          hearts: current.seats[index]?.hearts ?? 0,
        },
      );
      return { ...current, seats, mySeat: mine ? mine.seat_number + 1 : null, micOn: !!mine?.mic_enabled };
    });
    setSeatOf(Object.fromEntries(roomSync.guests.map((guest) => [guest.uid, guest.seat || null])));
  }, [roomSync.ready, roomSync.seats, roomSync.guests, authUserId]);

  useEffect(() => {
    setAdmins(roomSync.admins);
  }, [roomSync.admins]);

  useEffect(() => {
    if (!roomSync.ready) return;
    const targetIds = roomSync.guests.map((guest) => guest.uid).filter((id) => id !== authUserId);
    if (!targetIds.length) {
      setFollowing([]);
      return;
    }
    let active = true;
    void (supabase as any).from("follows").select("following_id")
      .eq("follower_id", authUserId).in("following_id", targetIds)
      .then(({ data, error }: { data: { following_id: string }[] | null; error: { message: string } | null }) => {
        if (!active) return;
        if (error) {
          console.warn("Room follow list unavailable", error.message);
          return;
        }
        setFollowing((data ?? []).map((row) => row.following_id));
      });
    return () => { active = false; };
  }, [authUserId, roomSync.ready, roomSync.guests]);

  const toggleUserFollow = async (targetId: string) => {
    if (targetId === authUserId || followRequests.current.has(targetId)) return;
    followRequests.current.add(targetId);
    try {
      const { data: existing, error: readError } = await (supabase as any).from("follows")
        .select("following_id").eq("follower_id", authUserId).eq("following_id", targetId).maybeSingle();
      if (readError) {
        toast.error(readError.message);
        return;
      }
      const result = existing
        ? await (supabase as any).from("follows").delete().eq("follower_id", authUserId).eq("following_id", targetId)
        : await (supabase as any).from("follows").insert({ follower_id: authUserId, following_id: targetId });
      if (result.error) {
        toast.error(result.error.message);
        return;
      }
      setFollowing((current) => existing
        ? current.filter((id) => id !== targetId)
        : current.includes(targetId) ? current : [...current, targetId]);
      toast.success(existing ? "تم إلغاء المتابعة" : "تمت متابعة المستخدم");
    } finally {
      followRequests.current.delete(targetId);
    }
  };

  useEffect(() => {
    const meta = roomSync.room;
    if (!roomSync.ready || !meta) return;
    setInfo((current) => ({ ...current, name: meta.name || meta.title || current.name, topic: meta.description || current.topic, notice: meta.notice ?? current.notice, isPrivate: meta.room_type === "private" }));
    setCoverUrl(meta.cover_url || meta.cover || null);
  }, [roomSync.ready, roomSync.room]);

  useEffect(() => {
    if (roomSync.syncError) toast.error(roomSync.syncError);
  }, [roomSync.syncError]);

  useEffect(() => {
    if (!roomSync.ready || !roomSync.joinedAt) return;
    // Show only messages created at/after this user's confirmed join. Older
    // history remains untouched in the database and stays hidden on this visit.
    const joinBoundary = Date.parse(roomSync.joinedAt);
    setMsgs(roomSync.messages
      .filter((message) => {
        const createdAt = Date.parse(message.createdAt);
        return Number.isFinite(createdAt) && createdAt >= joinBoundary;
      })
      .map((message) => ({
        id: Date.parse(message.createdAt),
        kind: "chat" as const,
        text: message.text,
        senderId: message.senderId,
        senderName: message.senderName,
      })));
  }, [roomSync.ready, roomSync.joinedAt, roomSync.messages]);

  const close = useCallback(() => setPanel(null), []);

  // Always pull the authoritative room roster when the gift box opens so it
  // cannot display a stale/empty recipient snapshot from an earlier render.
  useEffect(() => {
    if (panel !== "giftbox" || !roomSync.ready) return;
    void roomSync.refreshRoster().catch((error) => {
      console.warn("Gift box recipient list refresh failed", error);
      toast.error("تعذر تحميل أعضاء الغرفة للإهداء. تحقق من الاتصال ثم أعد فتح الصندوق.");
    });
  }, [panel, roomSync.ready, roomSync.refreshRoster]);

  const refreshGameWallet = useCallback(async () => {
    const { data, error } = await supabase.from("profiles").select("coins").eq("id", authUserId).maybeSingle();
    if (error) {
      console.warn("Game wallet refresh failed", error.message);
      return;
    }
    if (data) setRoom((current) => ({ ...current, coins: Number(data.coins ?? 0) }));
  }, [authUserId, roomSync.refresh]);
  const closeActiveGame = useCallback(() => setActiveGame(null), []);
  const openWalletFromGame = useCallback(() => {
    setActiveGame(null);
    void navigate({ to: "/wallet" });
  }, [navigate]);
  const closeInvite = useCallback(() => setInviteSeat(null), []);
  const addMsg = (kind: Msg["kind"], text: string) => {
    idRef.current += 1;
    const id = idRef.current;
    setMsgs((m) => [...m, { id, kind, text }]);
    return id;
  };

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs, tab]);

  useEffect(() => {
    if (!seatEmoji) return;
    const t = window.setTimeout(() => setSeatEmoji(null), 2500);
    return () => window.clearTimeout(t);
  }, [seatEmoji]);
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (!currentTrack) {
      a.pause();
      return;
    }
    a.src = currentTrack;
    const startedAt = musicStartedAt;
    const syncAndPlay = () => {
      if (!active) return;
      if (startedAt) a.currentTime = Math.max(0, (Date.now() - startedAt) / 1000);
      a.play().catch(() => {
        // Playback can be blocked until the listener interacts with the app.
        console.warn("Room music playback awaits user interaction");
      });
    };
    let active = true;
    if (a.readyState >= 1) syncAndPlay();
    else a.addEventListener("loadedmetadata", syncAndPlay, { once: true });
    return () => { active = false; a.removeEventListener("loadedmetadata", syncAndPlay); };
  }, [currentTrack, musicStartedAt]);
  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);
  useEffect(() => {
    if (!cast) return;
    const t = window.setTimeout(() => setCast(null), COMBO_SECONDS * 1000);
    return () => window.clearTimeout(t);
  }, [cast]);
  useEffect(() => {
    if (!combo) return;
    const t = window.setTimeout(() => setCombo(null), COMBO_SECONDS * 1000);
    return () => window.clearTimeout(t);
  }, [combo]);

  const toggleMic = async () => {
    if (room.micOn) {
      mic.stop();
      setRoom((r) => setMic(r, false));
      try {
        await roomSync.setMicEnabled(false);
        await mic.refreshRole();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "تعذر إغلاق الميكروفون");
      }
      return;
    }
    if (room.mySeat === null || !roomSync.seats.some((seat) => seat.user_id === authUserId)) return;
    try {
      // Commit the mic-seat state first; the Agora token service only grants publish rights to active speakers.
      await roomSync.setMicEnabled(true);
      await mic.start();
      setRoom((r) => setMic(r, true));
    } catch (error) {
      mic.stop();
      await roomSync.setMicEnabled(false).catch(() => undefined);
      await mic.refreshRole().catch(() => undefined);
      toast.error(error instanceof Error ? error.message : "تعذر تشغيل الميكروفون");
    }
  };

  const leaveMic = () => {
    mic.stop();
    void roomSync.leaveSeat().catch((error) => toast.error(error.message));
    setRoom(leaveSeat);
    setCardSeat(null);
    close();
  };

  async function exitRoom() {
    // Stop the physical microphone immediately, then clear the persisted seat/mic state.
    mic.stop();
    setPlaying(null);
    setRoom((current) => setMic(current, false));
    try {
      await roomSync.leaveSeat();
      setRoom(leaveSeat);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تحرير مقعدك");
    }
    onExitRoom();
  }

  /** The other account sitting on a seat right now, if any. */
  const guestAt = (no: number) =>
    no !== room.mySeat && room.seats.some((s) => s.no === no && s.occupied)
      ? roomSync.guests.find((g) => seatOf[g.uid] === no && !banned.includes(g.uid) && !kicked.includes(g.uid))
      : undefined;
  /** People in the room who are not on a seat and can be invited onto the mic. */
  const offMic = roomSync.guests.filter((g) => g.uid !== authUserId && !banned.includes(g.uid) && !kicked.includes(g.uid) && !seatOf[g.uid]);
  const everyone: Member[] = [
    { id: authUserId, publicId: user.uid, name: ME.name, img: IMG.avatar, owner: authUserId === roomOwnerId },
    ...roomSync.guests.filter((g) => g.uid !== authUserId).map((g) => ({ id: g.uid, publicId: g.publicId, name: g.name, img: g.img || IMG.avatar, owner: g.uid === roomOwnerId })),
  ];
  const members = everyone.filter((m) => !banned.includes(m.id)).map((m) => ({ ...m, followsRoom: roomFollowers.includes(m.id) }));
  // Declare ownership before effects that read it in their dependency arrays.
  const isRoomOwner = authUserId === roomOwnerId;
  useEffect(() => {
    if (!roomSync.ready) return;
    const currentIds = roomSync.guests.map((guest) => guest.uid);
    if (seenGuestIds.current.size === 0) {
      currentIds.forEach((id) => seenGuestIds.current.add(id));
      return;
    }
    const newcomer = roomSync.guests.find((guest) => !seenGuestIds.current.has(guest.uid));
    currentIds.forEach((id) => seenGuestIds.current.add(id));
    if (newcomer && isRoomOwner && !banned.includes(newcomer.uid) && !kicked.includes(newcomer.uid)) {
      setInviteCandidate({ uid: newcomer.uid, name: newcomer.name });
    }
  }, [roomSync.ready, roomSync.guests, isRoomOwner, banned, kicked]);
  const recordRoomAction = async (actionKey: string, targetUserId: string | null = null, metadata: Record<string, unknown> = {}) => {
    const { error } = await (supabase as any).rpc("record_room_action", {
      p_room_id: roomId, p_action_key: actionKey, p_target_user_id: targetUserId, p_metadata: metadata,
    });
    if (error) console.warn("[room-action-log]", error.message);
  };
  const refreshRoomKicks = async () => {
    if (authUserId !== roomOwnerId) return;
    const { data, error } = await (supabase as any).rpc("list_room_kicks", { p_room_id: roomId });
    if (error) { console.warn("[room-kicks]", error.message); return; }
    setRoomKicks((data ?? []).map((row: any) => ({
      id: row.user_id, publicId: row.public_uid ?? row.public_id ?? null,
      name: row.user_name || "مستخدم", img: row.avatar_url || IMG.avatar, owner: false,
      kickedAt: row.created_at, expiresAt: row.expires_at, durationMinutes: row.duration_minutes,
    })));
  };
  const refreshRoomLogs = async () => {
    if (authUserId !== roomOwnerId) return;
    const { data, error } = await (supabase as any).rpc("list_room_action_logs", { p_room_id: roomId });
    if (error) { console.warn("[room-action-log]", error.message); return; }
    setRoomLogs(data ?? []);
  };
  const unkickRoomMember = async (id: string) => {
    const { error } = await (supabase as any).rpc("moderate_room_ban", { p_room_id: roomId, p_user_id: id, p_banned: false });
    if (error) return toast.error(error.message);
    void recordRoomAction("kick_lifted", id);
    setRoomKicks((items) => items.filter((item) => item.id !== id));
    await roomSync.refresh();
    toast.success("تم إلغاء الطرد");
  };
  useEffect(() => {
    if (panel === "info" && authUserId === roomOwnerId) void refreshRoomKicks();
    if (panel === "log" && authUserId === roomOwnerId) void refreshRoomLogs();
  }, [panel, roomId, authUserId, roomOwnerId]);
  const banFromRoom = async (id: string) => {
    const { error } = await (supabase as any).rpc("moderate_room_ban", { p_room_id: roomId, p_user_id: id, p_banned: true });
    if (error) return toast.error(error.message);
    void recordRoomAction("member_banned", id);
    await roomSync.refresh();
    toast("تم حظر العضو من الغرفة");
  };
  const unban = async (id: string) => {
    const { error } = await (supabase as any).rpc("moderate_room_ban", { p_room_id: roomId, p_user_id: id, p_banned: false });
    if (error) return toast.error(error.message);
    void recordRoomAction("member_unbanned", id);
    setKicked((k) => k.filter((x) => x !== id));
    await roomSync.refresh();
    toast("تم إلغاء الحظر");
  };

  const saveRoomInfo = async (next: RoomInfoState) => {
    if (authUserId !== roomOwnerId) return toast.error("تعديل بيانات الغرفة من صلاحية صاحب الغرفة فقط");
    const { data, error } = await supabase.from("rooms").update({ name: next.name, title: next.name, description: next.topic, notice: next.notice, updated_at: new Date().toISOString() }).eq("id", roomId).eq("owner_id", authUserId).select("id").maybeSingle();
    if (error || !data) return toast.error(error?.message ?? "لم يتم حفظ بيانات الغرفة");
    setInfo(next);
    void recordRoomAction("room_info_updated", null, { name: next.name, topic: next.topic, notice: next.notice });
    await roomSync.refresh();
    toast.success("تم حفظ بيانات الغرفة ومزامنتها");
  };
  /** Everyone on a seat can receive a gift; the other accounts come first. */
  const recipients: Recipient[] = room.seats
    .filter((s) => s.occupied)
    .map((s) => {
      const g = guestAt(s.no);
      return g ? { no: s.no, name: g.name, img: g.img } : { no: s.no, name: ME.name, img: IMG.avatar };
    })
    .sort((a, b) => Number(a.no === room.mySeat) - Number(b.no === room.mySeat));

  // Use the same live room roster shown by the room's member list. Do not apply a
  // second RPC-derived ID whitelist here: it can hide valid room accounts when the
  // membership RPC and the visible roster are briefly out of sync.
  const giftBoxRecipients = roomSync.guests
    .filter((member) => !banned.includes(member.uid) && !kicked.includes(member.uid))
    .map((member) => ({ id: member.uid, seat: member.seat, name: member.name, img: member.img || IMG.avatar }));

  const onSeat = (seat: Seat) => {
    setSelectedCardUser(null);
    if (seat.no === room.mySeat || guestAt(seat.no)) setCardSeat(seat.no);
    else setSeatMenu(seat.no);
  };

  /** Pays for the gift; returns false (with a notice) when it cannot be sent. */
  const payGift = async (gift: Gift, qty: number, recipientIds: string[], applyOptimisticBalance = true): Promise<boolean> => {
    const still = [...new Set(recipientIds)].filter(Boolean);
    if (!still.length) {
      toast("لم يعد المستلمون المحددون موجودين في الغرفة");
      return false;
    }
    if (!gift.catalogId) {
      toast.error("هذه الهدية غير مرتبطة بأصل منشور في الخادم ولا يمكن إرسالها");
      return false;
    }
    const safeQuantity = Math.max(1, Math.floor(Number(qty) || 0));
    const estimatedCost = gift.price * safeQuantity * still.length;
    if (applyOptimisticBalance) setRoom((current) => ({ ...current, coins: Math.max(0, current.coins - estimatedCost) }));
    let actualCost = 0;
    let remaining = safeQuantity;
    // The database RPC accepts up to 520 units per call; larger combo or gift-box
    // quantities are sent as consecutive batches to every selected recipient.
    while (remaining > 0) {
      const chunk = Math.min(520, remaining);
      const { data: paymentResult, error } = await (supabase as any).rpc("send_catalog_gift_batch", {
        p_catalog_id: gift.catalogId,
        p_receiver_ids: still,
        p_room_id: roomId,
        p_quantity: chunk,
        p_batch_id: crypto.randomUUID(),
      });
      if (error) {
        void supabase.from("profiles").select("coins").eq("id", authUserId).maybeSingle().then(({ data: wallet }) => {
          if (wallet) setRoom((current) => ({ ...current, coins: Number(wallet.coins ?? 0) }));
        });
        toast.error(error.message);
        return false;
      }
      const chunkEstimate = gift.price * chunk * still.length;
      actualCost += Array.isArray(paymentResult?.results)
        ? paymentResult.results.reduce((sum: number, result: any) => sum + Number(result?.total ?? 0), 0)
        : chunkEstimate;
      remaining -= chunk;
    }
    if (Number.isFinite(actualCost) && actualCost !== estimatedCost) {
      setRoom((current) => ({ ...current, coins: Math.max(0, current.coins + estimatedCost - actualCost) }));
    }
    // Realtime keeps the room in sync without a second wallet/roster round-trip.
    return true;
  };

  /** Announces the gift in this room when the amount sent becomes a luxury one. */
  const announce = (gift: Gift, qty: number, targets: number[], before: number) => {
    const n = targets.length;
    if (!n) return;
    const selectedRecipients = recipients.filter((r) => targets.includes(r.no));
    const names = selectedRecipients.map((r) => r.name);
    const to = names.length === recipients.length && names.length > 1 ? "الجميع" : names.join("، ");
    const recipientIds = selectedRecipients.map((recipient) => recipient.id);
    setCast((current) => {
      const now = Date.now();
      const sameCombo = !!current
        && current.fromId === authUserId
        && current.gift.catalogId === gift.catalogId
        && current.recipientIds?.length === recipientIds.length
        && recipientIds.every((id) => current.recipientIds?.includes(id))
        && now - castLastTapRef.current < COMBO_SECONDS * 1000;
      castLastTapRef.current = now;
      const id = sameCombo ? current.id : now * 100 + (++castSequenceRef.current % 100);
      return { id, from: user.name, img: user.avatarUrl || IMG.avatar, fromId: authUserId, to, toImg: selectedRecipients[0]?.img || IMG.avatar, gift, qty, room: info.name, total: gift.price * qty * n, sourceRoomId: roomId, recipientIds };
    });
  };

  /** Each incoming gift starts immediately; simultaneous gifts never wait in a serial queue. */
  const finishGiftFlight = (id: number) => {
    if (pendingGiftFlights.current.has(id)) {
      finishedGiftFlights.current.add(id);
      return;
    }
    finishedGiftFlights.current.delete(id);
    setFlights((current) => current.filter((flight) => flight.id !== id));
  };
  const settleGiftFlight = (id: number, paid: boolean) => {
    pendingGiftFlights.current.delete(id);
    const alreadyFinished = finishedGiftFlights.current.has(id);
    if (!paid || alreadyFinished) {
      finishedGiftFlights.current.delete(id);
      setFlights((current) => current.filter((flight) => flight.id !== id));
    }
  };
  const showGift = (gift: Gift, targets: number[], fast: boolean, qty = 1, recipientAvatars?: { seat: number; name: string; img: string }[]) => {
    flightId.current += 1;
    const id = flightId.current;
    const nextFlight = { id, gift, targets, fast, qty, recipientAvatars };
    // Keep the animation layer bounded on low-memory Android devices.
    // Payments and realtime gift records continue independently; only the oldest
    // visual effect is retired when a burst exceeds the three-flight render budget.
    setFlights((current) => {
      if (current.length < 3) return [...current, nextFlight];
      const [retired, ...visible] = current;
      pendingGiftFlights.current.delete(retired.id);
      finishedGiftFlights.current.delete(retired.id);
      return [...visible, nextFlight];
    });
    return id;
  };

  useEffect(() => {
    if (!roomSync.ready) return;
    const tracker = seenGiftEvents.current;
    if (!tracker.initialized) {
      roomSync.giftEvents.forEach((event) => tracker.ids.add(event.id));
      tracker.initialized = true;
      return;
    }
    for (const event of roomSync.giftEvents) {
      if (tracker.ids.has(event.id)) continue;
      if (!catalogGifts.length) continue;
      tracker.ids.add(event.id);
      if (event.senderId === authUserId) continue;
      const receiver = roomSync.guests.find((guest) => guest.uid === event.receiverId);
      if (!receiver) continue;
      const gift = catalogGifts.find((item) => item.catalogId === event.catalogId);
      if (!gift) continue;
      const receiverSeat = Number(receiver.seat) > 0 ? Number(receiver.seat) : -(roomSync.guests.findIndex((member) => member.uid === event.receiverId) + 1);
      const batchId = event.batchId;
      if (batchId && event.batchTotal > 1) {
        if (completedIncomingGiftBatches.current.has(batchId)) continue;
        let batch = pendingIncomingGiftBatches.current.get(batchId);
        if (!batch) {
          batch = { gift, targets: new Set<number>(), recipients: new Map<number, Recipient>(), senderAvatar: roomSync.guests.find((member) => member.uid === event.senderId)?.img || IMG.avatar, senderName: roomSync.guests.find((member) => member.uid === event.senderId)?.name || "مستخدم", quantity: event.quantity, expected: event.batchTotal, timer: null };
          pendingIncomingGiftBatches.current.set(batchId, batch);
        }
        batch.targets.add(receiverSeat);
        batch.recipients.set(receiverSeat, { no: receiverSeat, name: receiver.name, img: receiver.img || IMG.avatar });
        batch.quantity = Math.max(batch.quantity, event.quantity);
        const finishBatch = () => {
          const pending = pendingIncomingGiftBatches.current.get(batchId);
          if (!pending) return;
          pendingIncomingGiftBatches.current.delete(batchId);
          completedIncomingGiftBatches.current.add(batchId);
          if (completedIncomingGiftBatches.current.size > 200) {
            const oldest = completedIncomingGiftBatches.current.values().next().value;
            if (oldest) completedIncomingGiftBatches.current.delete(oldest);
          }
          const batchRecipients = [...pending.recipients.values()];
          showGift(pending.gift, [...pending.targets], false, pending.quantity, batchRecipients);
          const names = batchRecipients.map((item) => item.name);
          addMsg("gift", pending.senderName + " أرسل " + pending.gift.name + " ×" + pending.quantity + " إلى " + (names.length <= 2 ? names.join(" و") : names[0] + " وآخرون"));
        };
        if (batch.targets.size >= batch.expected) {
          if (batch.timer !== null) window.clearTimeout(batch.timer);
          finishBatch();
        } else if (batch.timer === null) {
          batch.timer = window.setTimeout(finishBatch, 450);
        }
      } else {
        showGift(gift, [receiverSeat], false, event.quantity, [{ no: receiverSeat, name: receiver.name, img: receiver.img || IMG.avatar }]);
        const senderName = roomSync.guests.find((member) => member.uid === event.senderId)?.name || "مستخدم";
        addMsg("gift", senderName + " أرسل " + event.giftName + " ×" + event.quantity + " إلى " + receiver.name);
      }
    }
  }, [roomSync.ready, roomSync.giftEvents, roomSync.guests, catalogGifts, authUserId]);

  const onSendGift = async (gift: Gift, qty: number, recipientIds: string[]): Promise<boolean> => {
    if (!gift.catalogId) return false;
    const selected = recipientIds
      .map((id) => giftBoxRecipients.find((member) => member.id === id))
      .filter((member): member is (typeof giftBoxRecipients)[number] => !!member);
    const receiverIds = [...new Set(selected.map((member) => member.id))];
    if (!receiverIds.length) {
      toast.error("اختر مستخدماً من قائمة المستلمين");
      return false;
    }
    const targets = selected.map((member, index) => Number(member.seat) > 0 ? Number(member.seat) : -(index + 1));
    const flight = showGift(gift, targets, false, qty, selected.map((member, index) => ({ seat: targets[index], name: member.name, img: member.img || IMG.avatar })));
    pendingGiftFlights.current.add(flight);
    close();
    const paid = await payGift(gift, qty, receiverIds, true);
    if (!paid) {
      settleGiftFlight(flight, false);
      return false;
    }
    settleGiftFlight(flight, true);
    const names = selected.map((member) => member.name);
    const msgId = addMsg("gift", `${ME.name} أرسل ${gift.name} ×${qty} إلى ${names.join("، ")}`);
    comboCountsRef.current.set(msgId, 1);
    announce(gift, qty, targets, 0);
    setCombo({
      gift, qty, targets, recipientIds: receiverIds,
      recipientNames: names,
      count: 1, msgId,
    });
    return true;
  };

  // Every combo tap starts its own payment immediately; gift animation never blocks another tap.
  const onComboSend = () => {
    const requested = combo;
    if (!requested) return;
    const recipientAvatars = requested.targets.map((seat, index) => {
      const member = giftBoxRecipients.find((candidate) => candidate.id === requested.recipientIds[index]);
      return { seat, name: member?.name ?? requested.recipientNames[index] ?? "مستخدم", img: member?.img || IMG.avatar };
    });

    const flight = showGift(requested.gift, requested.targets, false, requested.qty, recipientAvatars);
    pendingGiftFlights.current.add(flight);

    const count = (comboCountsRef.current.get(requested.msgId) ?? requested.count) + 1;
    comboCountsRef.current.set(requested.msgId, count);
    const totalQuantity = requested.qty * count;
    setCombo((current) => current?.msgId === requested.msgId ? { ...current, count } : current);
    const to = requested.recipientIds.length === giftBoxRecipients.length && requested.recipientNames.length > 1 ? "الجميع" : requested.recipientNames.join("، ");
    const text = user.name + " أرسل " + requested.gift.name + " ×" + totalQuantity + " إلى " + to;
    setMsgs((messages) => messages.map((item) => item.id === requested.msgId ? { ...item, text } : item));
    announce(requested.gift, totalQuantity, requested.targets, requested.qty * (count - 1));

    const tapCost = requested.gift.price * requested.qty * requested.recipientIds.length;
    setRoom((current) => ({ ...current, coins: Math.max(0, current.coins - tapCost) }));

    // A separate RPC per tap prevents one unfinished animation/payment batch from holding later taps.
    void payGift(requested.gift, requested.qty, requested.recipientIds, false)
      .then((paid) => settleGiftFlight(flight, paid))
      .catch((error) => {
        settleGiftFlight(flight, false);
        toast.error(error instanceof Error ? error.message : "تعذر إرسال الهدية");
      });
  };

  const onEmoji = (item: import("@/lib/rooms-data").RoomEmojiAsset) => {
    if (room.mySeat !== null) {
      setSeatEmoji(item.url);
      setSeatEmojiKey((key) => key + 1);
    } else {
      const payload = `[[emoji:${item.id}]]`;
      addMsg("chat", payload);
      void roomSync.sendMessage(payload).catch((error) => toast.error(error instanceof Error ? error.message : "تعذر إرسال الإيموجي"));
    }
  };

  const sendChat = () => {
    const text = draft.trim().slice(0, 200);
    if (!text) return;
    void roomSync.sendMessage(text).then(() => { setDraft(""); close(); }).catch((error) => toast.error(error.message));
  };

  const pickBg = async (bg: Background) => {
    if (authUserId !== roomOwnerId) return toast.error("تغيير خلفية الغرفة من صلاحية صاحب الغرفة فقط");
    const { data, error } = await supabase.from("rooms")
      .update({ background_url: bg.img, updated_at: new Date().toISOString() })
      .eq("id", roomId).eq("owner_id", authUserId)
      .select("id,background_url").maybeSingle();
    if (error || !data) return toast.error(error?.message || "لم يتم حفظ خلفية الغرفة");
    setBgId(bg.id);
    setCustomBg(null);
    await roomSync.refresh();
    toast.success("تم حفظ خلفية الغرفة ومزامنتها للجميع");
  };
  const customBgPick = async (file: File) => {
    if (authUserId !== roomOwnerId) return toast.error("تغيير خلفية الغرفة من صلاحية صاحب الغرفة فقط");
    if (!file.type.startsWith("image/")) return toast.error("اختر ملف صورة");
    const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "img";
    const path = "room-backgrounds/" + roomId + "/" + authUserId + "/" + crypto.randomUUID() + "." + extension;
    const storage = supabase.storage.from("sada-app-assets");
    const uploaded = await storage.upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
    if (uploaded.error) return toast.error(uploaded.error.message);
    const { data } = storage.getPublicUrl(path);
    const { data: savedRoom, error } = await supabase.from("rooms")
      .update({ background_url: data.publicUrl, updated_at: new Date().toISOString() })
      .eq("id", roomId).eq("owner_id", authUserId)
      .select("id,background_url").maybeSingle();
    if (error || !savedRoom) {
      await storage.remove([path]);
      return toast.error(error?.message || "تم رفع الصورة لكن لم يتم ربطها بالغرفة");
    }
    setCustomBg(data.publicUrl);
    setBgId("custom");
    await roomSync.refresh();
    toast.success("تم حفظ خلفية الغرفة ومزامنتها للجميع");
  };
  const addTracks = async (files: File[]) => {
    const audioFiles = files.filter((file) => file.type.startsWith("audio/"));
    if (audioFiles.length === 0) return toast.error("اختر ملفًا صوتيًا");
    const storage = supabase.storage.from("sada-app-assets");
    let savedCount = 0;
    for (const file of audioFiles) {
      if (file.size > 100 * 1024 * 1024) {
        toast.error("حجم الملف يتجاوز الحد المسموح (100 ميجابايت)");
        continue;
      }
      const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "audio";
      const path = "room-music/" + roomId + "/" + authUserId + "/" + crypto.randomUUID() + "." + extension;
      const uploaded = await storage.upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
      if (uploaded.error) {
        toast.error(uploaded.error.message);
        continue;
      }
      const publicUrl = storage.getPublicUrl(path).data.publicUrl;
      const { data, error } = await (supabase as any).from("room_music_tracks").insert({
        room_id: roomId,
        uploader_id: authUserId,
        name: file.name.replace(/\.[^.]+$/, ""),
        storage_path: path,
        public_url: publicUrl,
        mime_type: file.type,
        size_bytes: file.size,
      }).select("id").single();
      if (error || !data) {
        await storage.remove([path]);
        toast.error(error?.message || "تعذر حفظ بيانات المقطع");
        continue;
      }
      setTracks((current) => [...current, {
        id: data.id,
        uploaderId: authUserId,
        storagePath: path,
        name: file.name.replace(/\.[^.]+$/, ""),
        url: publicUrl,
      }]);
      savedCount += 1;
    }
    if (savedCount > 0) toast.success("تم رفع الموسيقى وحفظها للغرفة");
  };

  const removeTrack = async (id: string) => {
    const track = tracks.find((item) => item.id === id);
    if (!track || track.uploaderId !== authUserId) return;
    const { error } = await (supabase as any).from("room_music_tracks").delete()
      .eq("id", id).eq("room_id", roomId).eq("uploader_id", authUserId);
    if (error) return toast.error(error.message);
    setTracks((current) => current.filter((item) => item.id !== id));
    if (playing === id) setPlaying(null);
    const removed = await supabase.storage.from("sada-app-assets").remove([track.storagePath]);
    if (removed.error) console.warn("Room music file cleanup failed", removed.error.message);
    toast.success("تم حذف المقطع من قائمة الغرفة");
  };
  useEffect(() => {
    if (!roomSync.room) return;
    const savedBackground = roomSync.room.background_url;
    if (!savedBackground) {
      setBgId("default");
      setCustomBg(null);
      return;
    }
    const matchingBackground = BACKGROUNDS.find((background) => background.img === savedBackground);
    if (matchingBackground) {
      setBgId(matchingBackground.id);
      setCustomBg(null);
    } else {
      setBgId("custom");
      setCustomBg(savedBackground);
    }
  }, [roomSync.room?.background_url]);
  // The database room row is authoritative; local state is only a fallback before it loads.
  const bgSrc = roomSync.room
    ? (roomSync.room.background_url || IMG.bg)
    : (bgId === "custom" && customBg ? customBg : (BACKGROUNDS.find((b) => b.id === bgId)?.img ?? IMG.bg));
  const currentCoverUrl = roomSync.room?.cover_url || roomSync.room?.cover || coverUrl;

  const lockRoom = async (pass: string) => {
    const { error } = await supabase.rpc("set_room_password", { p_room_id: roomId, p_password: pass });
    if (error) return toast.error(error.message);
    setInfo((i) => ({ ...i, isPrivate: true }));
    void recordRoomAction("room_privacy_changed", null, { isPrivate: true });
    setAskPassword(false);
    await roomSync.refresh();
    toast.success("تم قفل الغرفة وحفظ كلمة المرور للجميع");
  };
  const setPrivate = async (on: boolean) => {
    if (authUserId !== roomOwnerId) return toast.error("قفل الغرفة من صلاحية صاحب الغرفة فقط");
    if (on) {
      setAskPassword(true);
      return;
    }
    const { error } = await supabase.rpc("set_room_password", { p_room_id: roomId, p_password: null });
    if (error) return toast.error(error.message);
    setInfo((i) => ({ ...i, isPrivate: false }));
    void recordRoomAction("room_privacy_changed", null, { isPrivate: false });
    await roomSync.refresh();
    toast.success("تم فتح الغرفة للجميع");
  };
  const pickCover = async (file: File) => {
    if (authUserId !== roomOwnerId) return toast.error("تغيير صورة الغرفة من صلاحية صاحب الغرفة فقط");
    if (!file.type.startsWith("image/")) return toast.error("اختر ملف صورة");
    const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "img";
    const path = `room-covers/${roomId}/${authUserId}/${crypto.randomUUID()}.${extension}`;
    const storage = supabase.storage.from("sada-app-assets");
    const uploaded = await storage.upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
    if (uploaded.error) return toast.error(uploaded.error.message);
    const { data } = storage.getPublicUrl(path);
    const { data: savedRoom, error } = await supabase.from("rooms")
      .update({ cover: data.publicUrl, cover_url: data.publicUrl, updated_at: new Date().toISOString() })
      .eq("id", roomId).eq("owner_id", authUserId)
      .select("id,cover,cover_url").maybeSingle();
    if (error || !savedRoom) {
      await storage.remove([path]);
      return toast.error(error?.message || "تم رفع الصورة لكن لم يتم ربطها بالغرفة");
    }
    setCoverUrl(data.publicUrl);
    await roomSync.refresh();
    toast.success("تم حفظ صورة الغرفة ومزامنتها للجميع");
  };

  const isRoomAdmin = admins.includes(authUserId);
  const canManageRoomSeats = isRoomOwner || isRoomAdmin;
  const onTool = (a: ToolAction) => {
    if (a === "mode" && !canManageRoomSeats) {
      toast.error("نمط الغرفة من صلاحية صاحب الغرفة والمشرف فقط");
      return;
    }
    if (["background", "public"].includes(a) && !isRoomOwner) {
      toast.error("إعدادات الغرفة من صلاحية صاحب الغرفة فقط");
      return;
    }
    if (a === "log" && !isRoomOwner) {
      toast.error("سجلات الغرفة متاحة لصاحب الغرفة فقط");
      return;
    }
    if (["chat", "settings"].includes(a) && !canManageRoomSeats) {
      toast.error("إدارة الدردشة من صلاحية صاحب الغرفة والمشرف فقط");
      return;
    }
    switch (a) {
      case "messages":
        close();
        toast("قريباً");
        break;
      case "agency":
        close();
        void navigate({ to: "/agency" });
        break;
      case "agent":
        close();
        void navigate({ to: "/agent" });
        break;
      case "wallet":
        close();
        void navigate({ to: "/wallet" });
        break;
      case "background":
        setPanel("backgrounds");
        break;
      case "music":
        setPanel("music");
        break;
      case "public":
        if (!info.isPrivate) close();
        setPrivate(!info.isPrivate);
        break;
      case "chat":
        setPanel("chatSettings");
        break;
      case "log":
        setPanel("log");
        break;
      case "frameSettings":
        setPanel("frames");
        break;
      case "settings":
        setPanel("info");
        break;
      case "mute":
        setMuted((v) => !v);
        break;
      case "effects":
        setPanel("effects");
        break;
      case "mode":
        setPanel("mode");
        break;
      default:
        toast.error("إجراء غير مدعوم");
    }
  };

  const cardGuest = cardSeat === null || cardSeat === room.mySeat ? undefined : guestAt(cardSeat);
  const cardUser: CardUser | null = selectedCardUser ?? (
    cardSeat === null
      ? null
      : cardSeat === room.mySeat
        ? { no: cardSeat, name: ME.name, img: IMG.avatar, uid: authUserId, publicId: user.uid, vip: 0, wealth: ME.wealth, city: ME.city, gifts: ME.gifts, fans: ME.fans }
        : cardGuest
          ? { no: cardSeat, ...cardGuest }
          : null
  );
  const seatForMenu = room.seats.find((s) => s.no === seatMenu);
  const hearts = roomSync.giftStats.total;
  const level = roomLevel(hearts, LEVELS.map((l) => l.need));
  const roomGiftRanking = roomSync.guests
    .map((member) => ({ ...member, hearts: roomSync.giftStats.byReceiver[member.uid] ?? 0 }))
    .filter((member) => member.hearts > 0)
    .sort((a, b) => b.hearts - a.hearts || a.uid.localeCompare(b.uid));
  const seatCount = room.seats.length;
  // Count occupied microphone seats, not all people present in the room.
  const activeMicCount = new Set(roomSync.seats.filter((seat) => seat.seat_number >= 0 && seat.seat_number < seatCount && !!seat.user_id && !banned.includes(seat.user_id) && !kicked.includes(seat.user_id)).map((seat) => seat.user_id)).size;
  const fiveCols = seatCount % 5 === 0;
  const compact = seatCount > 8 && !fiveCols;
  // Room notices (join/share/system) are not chat messages; keep only user chat and real gift activity.
  const visible = msgs.filter((m) => {
    if (m.kind !== "chat" && m.kind !== "gift" && m.kind !== "lucky") return false;
    return tab === "all" || m.kind === tab || (tab === "chat" && m.kind === "lucky");
  });

  // Keep the complete room DOM and audio elements mounted while docked.
  // Moving the visual surface off-screen avoids a room remount on instant restore.
  if (roomSync.passwordRequired) {
    return (
      <main className={isEntryOverlay
        ? "pointer-events-auto fixed inset-0 z-[461] flex items-center justify-center bg-black/[0.12] px-4 py-6 text-white backdrop-blur-[1.5px]"
        : "relative isolate mx-auto flex h-dvh w-full max-w-[430px] items-center justify-center overflow-hidden bg-black/[0.12] px-5 text-white backdrop-blur-[2px]"}>
        <RoomEntryPasswordDialog
          roomName={roomSync.room?.name?.trim() || roomSync.room?.title?.trim() || "غرفة خاصة"}
          coverUrl={currentCoverUrl}
          error={roomSync.passwordError}
          onSubmit={submitEntryPassword}
          onCancel={isEntryOverlay ? (onCancelRoomEntry ?? onExitRoom) : onExitRoom}
        />
      </main>
    );
  }
  if (isEntryOverlay) return null;
  if (roomSync.syncError && !roomSync.ready) {
    return (
      <main className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col items-center justify-center gap-3 bg-background px-6 text-center text-foreground">
        <Lock className="size-10 text-destructive" aria-hidden />
        <h1 className="text-xl font-bold">تعذر دخول الغرفة</h1>
        <p className="text-sm font-semibold text-destructive">سبب الخطأ والتشخيص</p>
        <pre dir="auto" className="max-h-[38dvh] w-full overflow-auto whitespace-pre-wrap break-words rounded-xl border border-destructive/30 bg-black/35 p-3 text-start text-xs leading-6 text-foreground">{roomSync.syncError}</pre>
        <ErrorReportButton
          error={roomSync.syncError}
          source="room_entry_error"
          roomId={roomId}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-amber-500/50 bg-amber-500/10 px-8 py-2.5 font-bold text-amber-300 disabled:opacity-70"
        />
        <button type="button" onClick={() => window.location.reload()} className="gold-button mt-2 rounded-full px-8 py-2.5 font-bold">إعادة المحاولة</button>
        <button type="button" onClick={onExitRoom} className="rounded-full border border-border px-8 py-2.5 font-bold">رجوع</button>
      </main>
    );
  }

  return (
    <main data-room-mini={isMinimized ? "true" : "false"} aria-hidden={isMinimized || undefined} className={cn("voice-room relative mx-auto flex w-full min-w-0 max-w-[430px] flex-col overflow-hidden bg-black", "h-dvh min-h-[100dvh]")} style={isMinimized ? { position: "fixed", left: "-10000px", top: 0, width: "1px", height: "1px", minHeight: 0, maxHeight: "1px", overflow: "hidden", opacity: 0, pointerEvents: "none", zIndex: -1 } : undefined}>
      <h1 className="sr-only">غرفة الدردشة الصوتية: {info.name}</h1>
      <img
        src={bgSrc}
        alt=""
        fetchPriority="high"
        className="absolute inset-0 size-full object-cover"
      />
      <audio ref={audioRef} loop className="hidden" />
      {entryEffect ? (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-end justify-center overflow-hidden pb-[18%]">
          {entryEffect.normalEntry ? (
            <div className="absolute inset-0 z-40 flex items-center justify-center">
              {entryEffect.normalEntry.mimeType.toLowerCase().includes("svga") || entryEffect.normalEntry.url.toLowerCase().includes(".svga") ? (
                <SvgaAssetPlayer
                  src={entryEffect.normalEntry.url}
                  className="size-full"
                  loops={1}
                  contentMode="AspectFit"
                  dynamicImage={entryEffect.guest.img || IMG.avatar}
                  dynamicImageKey="Avatar"
                  dynamicText={entryEffect.guest.name || "مستخدم"}
                  dynamicTextKey="test"
                  onFinished={() => finishEntryLayer(entryEffect.guest.uid, "normal")}
                />
              ) : entryEffect.normalEntry.mimeType.toLowerCase().startsWith("video/") || entryEffect.normalEntry.url.toLowerCase().includes(".mp4") || entryEffect.normalEntry.url.toLowerCase().includes(".webm") ? (
                <video src={entryEffect.normalEntry.url} className="size-full object-contain" autoPlay muted playsInline onEnded={() => finishEntryLayer(entryEffect.guest.uid, "normal")} />
              ) : (
                <img src={entryEffect.normalEntry.url} alt="" className="size-full object-contain" onLoad={() => window.setTimeout(() => finishEntryLayer(entryEffect.guest.uid, "normal"), 2500)} />
              )}
            </div>
          ) : null}
          {entryEffect.src ? (
            <div className="absolute bottom-0 left-1/2 z-50 h-[148px] w-[min(96%,390px)] -translate-x-1/2">
              <SvgaAssetPlayer
                src={entryEffect.src}
                className="size-full"
                loops={1}
                contentMode="AspectFit"
                dynamicImage={entryEffect.guest.img || IMG.avatar}
                dynamicImageKey="Avatar"
                dynamicText={entryEffect.guest.name || "مستخدم"}
                dynamicTextKey="test"
                onFinished={() => finishEntryLayer(entryEffect.guest.uid, "level")}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {(!fx.lucky || !fx.gift) && (
        <>
          {[...globalGift, ...(cast && !globalGift.some((item) => item.id === cast.id) ? [cast] : [])].slice(0, 1).map((item) => {
            const category = item.category ?? (item.lucky ? "luck" : "all");
            const lucky = category === "luck";
            const famous = category === "famous";
            const prefix = lucky ? "lucky_bar" : famous ? "famous_bar" : "luxury_bar";
            const enabled = lucky
              ? giftBarConfig.lucky_enabled !== false && giftBarConfig.lucky_bar_enabled !== false
              : famous ? giftBarConfig.famous_bar_enabled !== false : giftBarConfig.luxury_bar_enabled !== false;
            if (!enabled) return null;
            return <WorldGiftBanner
              key={item.id}
              item={item}
              bannerUrl={(lucky ? giftStripUrl : famous ? famousStripUrl : roomStripUrl) ?? undefined}
              bannerMime={lucky ? giftStripMime : famous ? famousStripMime : roomStripMime}
              soundUrl={lucky && item.sourceRoomId === roomId ? giftBarSoundUrl ?? undefined : undefined}
              width={Number(giftBarConfig[prefix + "_width"]) || 420}
              height={Number(giftBarConfig[prefix + "_height"]) || 96}
              speed={Number(giftBarConfig[prefix + "_speed"]) || 1}
              durationSeconds={Math.max(1, Math.min(60, Number(giftBarConfig[prefix + "_duration_seconds"]) || 7))}
              position={String(giftBarConfig[prefix + "_position"] || "top")}
              stackIndex={0}
              startNumber={Number(giftBarConfig[prefix + "_start_number"]) || 1}
              chancePercent={lucky ? Number(giftBarConfig.lucky_chance_percent ?? giftBarConfig.lucky_rtp ?? 0) : 0}
              onSwipe={() => {
                setGlobalGift((current) => current.filter((entry) => entry.id !== item.id));
                if (cast?.id === item.id) setCast(null);
              }}
            />;
          })}
          <WinBanner wins={!fx.lucky && globalGift.length === 0 && !cast} luxury={false} own={null} winner={globalWinner[0] ?? null} onHide={() => setGlobalWinner((current) => current.slice(1))} onGiftDone={() => undefined} onWinnerDone={() => setGlobalWinner((current) => current.slice(1))} giftStripUrl={giftStripUrl} giftStripMime={giftStripMime} giftBarSoundUrl={giftBarSoundUrl} currentRoomId={roomId} giftBarConfig={giftBarConfig} gameStripUrl={gameStripUrl} gameStripMime={gameStripMime} roomStripUrl={roomStripUrl} roomStripMime={roomStripMime} famousStripUrl={famousStripUrl} famousStripMime={famousStripMime} rouletteWinStripUrl={rouletteWinStripUrl} rouletteWinStripMime={rouletteWinStripMime} rouletteSevenImageUrl={rouletteSevenImageUrl} rouletteSevenImageMime={rouletteSevenImageMime} rouletteGameImageUrl={rouletteGameImageUrl} farmGameImageUrl={farmGameImageUrl} farmWinStripUrl={farmWinStripUrl} farmWinStripMime={farmWinStripMime} gameStripWidth={gameStripSize.width} gameStripHeight={gameStripSize.height} luckyCoinRain={luckyCoinRain} luckyCoinHeight={Number(giftBarConfig.lucky_coin_height) || 110} />
        </>
      )}

      {/* Header */}
      <header className="relative z-10 flex items-center gap-[11px] px-3 pt-6">
        <div className="flex w-[54%] min-w-0 shrink-0 items-center gap-1.5 rounded-xl bg-foreground/10 p-1">
          <button
            type="button"
            aria-label="معلومات الغرفة"
            onClick={() => setPanel("info")}
            className="cover-3d flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg text-base"
          >
            {currentCoverUrl ? <img src={currentCoverUrl} alt="" decoding="async" fetchPriority="high" className="size-full object-cover object-center" /> : "م"}
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-medium leading-tight">{roomSync.room?.name?.trim() || roomSync.room?.title?.trim() || info.name?.trim() || "غرفة صوتية"}</p>
            <p className="flex items-center gap-1 truncate text-[10px] leading-tight text-foreground/85">
              {info.isPrivate && <Lock className="size-2.5 shrink-0 text-gold" aria-label="غرفة خاصة" />}
              <span className="truncate">{info.isPrivate ? "غرفة خاصة" : "غرفة عامة"}</span>
            </p>
          </div>
          <button
            type="button"
            aria-label={followed ? "إلغاء المتابعة" : "متابعة الغرفة"}
            aria-pressed={followed}
            onClick={() => void toggleRoomFollow()}
            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground/15"
          >
            <Heart className={cn("size-4 text-heart", followed && "fill-heart")} />
          </button>
        </div>
        <span className="flex-1" />
        <button type="button" aria-label="تصغير الغرفة" title="تصغير الغرفة" onClick={onMinimize} className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground/10">
          <Minimize2 className="size-4" strokeWidth={2.5} />
        </button>
        <button type="button" aria-label="الخروج" onClick={() => setPanel("parties")} className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground/10">
          <Power className="size-5" strokeWidth={2.5} />
        </button>
      </header>

      <div className="relative z-10 mt-2.5 flex items-center justify-between px-3">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="شعبية الغرفة" onClick={() => setPanel("level")} className="flex h-5 items-center gap-1 rounded-full bg-foreground/10 px-2 text-[10px]">
            <Flame className="size-3.5 fill-gold text-destructive" /> <span dir="ltr">{hearts}</span>
          </button>
          <button type="button" onClick={() => setPanel("ranking")} className="flex h-5 items-center gap-1 rounded-full bg-foreground/10 px-2 text-[10px]">
            <Trophy className="size-3.5 fill-gold text-gold" aria-hidden /> ترتيب الهدايا
          </button>
        </div>
        <button type="button" aria-label="أعضاء أونلاين في الغرفة" onClick={() => setPanel("members")} className="flex h-5 items-center gap-1 rounded-full bg-foreground/10 ps-0.5 pe-2 text-[10px]">
          <img src={IMG.avatar} alt="" className="size-4 rounded-full object-cover" />
          <Users className="size-3" aria-hidden /> {members.length}
        </button>
      </div>

      {/* Seats */}
      <section aria-label="المقاعد" className={cn("no-scrollbar relative z-10 mt-1 grid max-h-[46%] shrink-0 overflow-y-auto overflow-x-hidden pb-1 pt-2.5", fiveCols ? "grid-cols-5" : "grid-cols-4", compact || seatCount > 10 ? "gap-y-2" : "gap-y-[19px]")}>
        {room.seats.map((s) => (
          <SeatView
            key={s.no}
            seat={s}
            compact={compact}
            guest={s.no === room.mySeat ? undefined : guestAt(s.no)}
            mine={s.no === room.mySeat}
            authUserId={authUserId}
            guestAdmin={admins.includes(guestAt(s.no)?.uid ?? "")}
            guestMuted={micMuted.includes(guestAt(s.no)?.uid ?? "")}
            micOn={room.micOn}
            speaking={(() => { const speakerId = s.no === room.mySeat ? authUserId : guestAt(s.no)?.uid; const isOccupied = s.no === room.mySeat || !!guestAt(s.no); const isTalking = s.no === room.mySeat ? mic.speaking : !!mic.remoteSpeaking[String(guestAt(s.no)?.publicId ?? "")]; return isOccupied && (isTalking || (!!playing && musicStartedBy === speakerId)); })()}
            staticFrame={staticFrames}
            frame={s.no === room.mySeat ? seatFrames[authUserId] : seatFrames[guestAt(s.no)?.uid ?? ""]}
            voiceWave={waveFor(s.no === room.mySeat ? authUserId : (guestAt(s.no)?.uid ?? ""), s.no === room.mySeat ? user.uid : guestAt(s.no)?.publicId, s.no === room.mySeat ? user.specialId : guestAt(s.no)?.specialId)}
            emoji={seatEmoji}
            emojiKey={seatEmojiKey}
            showHearts={showHearts}
            supportValue={(() => { const uid = s.no === room.mySeat ? authUserId : guestAt(s.no)?.uid; return uid ? Math.max(0, (roomSync.giftStats.byReceiver[uid] ?? 0) - (seatGiftBaseline.current[uid] ?? (roomSync.giftStats.byReceiver[uid] ?? 0))) : 0; })()}
            onClick={() => onSeat(s)}
          />
        ))}
      </section>

      {/* Messages */}
      <div className="relative z-10 mt-5 flex min-h-0 flex-1 gap-2 px-3">
        <div role="tablist" aria-label="تصفية الرسائل" className="flex shrink-0 flex-col gap-2.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex w-[22px] items-center justify-center rounded-full py-4 text-xs [writing-mode:vertical-rl]",
                tab === t.id ? "tab-active" : "tab-pill",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div ref={listRef} className="no-scrollbar me-[84px] min-w-0 flex-1 space-y-2 overflow-x-hidden overflow-y-auto pb-2">
          {visible.length === 0 && <p className="rounded-md bg-foreground/10 px-2.5 py-1.5 text-[11.5px] text-foreground/70">لا توجد رسائل هنا بعد</p>}
          {visible.map((m) =>
            m.kind === "chat" || m.kind === "lucky" ? (
              <div key={m.id} className="flex items-start gap-1.5">
                <button type="button" aria-label={`فتح ملف ${m.senderName ?? ME.name}`} onClick={() => {
                  const senderId = m.senderId;
                  if (!senderId) return;
                  if (senderId === authUserId) {
                    setCardSeat(null);
                    setSelectedCardUser({ no: 0, name: user.name, img: user.avatarUrl || IMG.avatar, uid: authUserId, publicId: user.uid, vip: user.vip, wealth: user.wealth, city: user.city, gifts: user.gifts, fans: user.fans });
                    return;
                  }
                  const sender = roomSync.guests.find((guest) => guest.uid === senderId);
                  if (!sender) return;
                  setCardSeat(null);
                  setSelectedCardUser({ no: sender.seat, ...sender });
                }} className="shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
                  <span className="relative block size-6"><img src={m.senderId === authUserId ? (user.avatarUrl || IMG.avatar) : (roomSync.guests.find((guest) => guest.uid === m.senderId)?.img || IMG.avatar)} alt="" className="size-full rounded-full object-cover" /><AvatarFrame asset={seatFrames[m.senderId ?? ""] ?? null} /></span>
                </button>
                <div className="min-w-0">
                  <UserDisplayName name={m.senderName ?? ME.name} uid={m.senderId ?? authUserId} vip={0} className="text-start text-[12px] font-medium leading-4 text-white" />
                  {(() => {
                    const publicId = String(m.senderId === authUserId ? user.uid : roomSync.guests.find((guest) => guest.uid === m.senderId)?.publicId ?? "").trim();
                    return /^\d+$/.test(publicId) ? <span className="ms-1 text-[9px] text-white/65" dir="ltr">ID:{publicId}</span> : null;
                  })()}
                  <TagBadge tag={tag} />
                  {(() => {
                    const bubble = m.senderId ? seatBubbles[m.senderId] : null;
                    const bubbleMime = bubble?.mimeType.toLowerCase() ?? "";
                    return (
                      <div className={cn(
                        "relative mt-1 w-fit max-w-full overflow-hidden rounded-md text-[11.5px] leading-4",
                        bubble ? "min-h-9 px-3 py-2" : "bg-foreground/12 px-2.5 py-1.5",
                      )}>
                        {bubble ? (
                          bubbleMime.includes("svga") ? (
                            <SvgaAssetPlayer src={bubble.url} className="pointer-events-none absolute inset-0 size-full" loops={0} muteAudio contentMode="AspectFill" />
                          ) : bubbleMime.startsWith("video/") ? (
                            <video src={bubble.url} autoPlay muted loop playsInline className="pointer-events-none absolute inset-0 size-full object-fill" />
                          ) : (
                            <img src={bubble.url} alt="" className="pointer-events-none absolute inset-0 size-full object-fill" />
                          )
                        ) : null}
                        <span className="relative z-10 break-words">
                          {m.kind === "lucky" ? (
                            <span className="flex items-center gap-2">
                              رقم الحظ <span className="lucky-number text-2xl font-black leading-none" dir="ltr">{m.text}</span>
                            </span>
                          ) : /^\[\[emoji:[0-9a-f-]+\]\]$/i.test(m.text) ? (
                            <img src={roomEmojis.find((emoji) => emoji.id === m.text.slice(8, -2))?.url ?? ""} alt="إيموجي" className="size-12 object-contain" />
                          ) : m.text}
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>
            ) : (
              <div
                key={m.id}
                className={cn(
                  "w-fit max-w-full break-words whitespace-pre-wrap rounded-md bg-foreground/12 px-2.5 py-1.5 text-[11.5px] leading-4",
                  m.kind === "join" && "text-mint",
                  m.kind === "gift" && "text-coin",
                )}
              >
                {m.kind === "share" ? (
                  <button type="button" onClick={() => toast("تم إبلاغ المعجبين")} className="flex items-center gap-3 text-start">
                    <span>{m.text}</span>
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground/25">
                      <Flag className="size-3.5 fill-foreground" aria-hidden />
                    </span>
                  </button>
                ) : (
                  m.text
                )}
              </div>
            ),
          )}
        </div>
        <div className="absolute bottom-2 left-1.5 flex flex-col items-start gap-2">
          <button type="button" aria-label="صندوق مستوى الغرفة" onClick={() => setPanel("level")}>
            <img src={IMG.chestGreen} alt="" className="w-[53px]" />
          </button>
        </div>
      </div>

      {isRoomOwner && inviteCandidate && panel === null && (
        <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+4.8rem)] left-3 right-3 z-30 flex items-center gap-3 rounded-2xl border border-amber-300/35 bg-gradient-to-l from-amber-950/95 via-slate-900/95 to-slate-950/95 px-3 py-2.5 text-white shadow-[0_8px_28px_rgba(0,0,0,.4)]" dir="rtl">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-amber-300"><Mic className="size-5" aria-hidden /></span>
          <span className="min-w-0 flex-1 truncate text-xs font-semibold">انضم {inviteCandidate.name} إلى الغرفة</span>
          <button type="button" onClick={() => {
            const freeSeat = room.seats.find((seat) => !seat.locked && !seat.occupied);
            if (!freeSeat) { toast("لا يوجد مقعد متاح على المايك"); return; }
            const guest = roomSync.guests.find((item) => item.uid === inviteCandidate.uid);
            if (!guest) { setInviteCandidate(null); return; }
            void roomSync.inviteToSeat(guest.uid, freeSeat.no - 1).then(() => {
              toast.success(`تمت دعوة ${guest.name} إلى المايك`);
              setInviteCandidate(null);
            }).catch((error) => toast.error(error instanceof Error ? error.message : "تعذرت دعوة المستخدم إلى المايك"));
          }} className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300/60 bg-gradient-to-b from-amber-300 to-yellow-600 px-3 py-2 text-[11px] font-bold text-amber-950 shadow-md">
            <span>دعوة إلى المايك</span><ChevronUp className="size-4" aria-hidden />
          </button>
          <button type="button" aria-label="إخفاء الدعوة" onClick={() => setInviteCandidate(null)} className="shrink-0 text-white/65">×</button>
        </div>
      )}

      {/* Bottom bar */}
      <nav aria-label="أدوات الغرفة" className="relative z-10 flex items-center gap-[15px] pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] ps-[18px] pe-[11px] pt-2">
        <button type="button" aria-label="اكتب رسالة" onClick={() => setPanel("input")}><MessageCircleMore className="size-[26px] drop-shadow-md" /></button>
        <button type="button" aria-label="الإيموجي" onClick={() => setPanel("emoji")}><Smile className="size-[26px] drop-shadow-md" /></button>
        {room.mySeat !== null && roomSync.seats.some((seat) => seat.user_id === authUserId) && (
          <button
            type="button"
            aria-label={room.micOn ? "كتم الميكروفون" : "فتح الصوت"}
            aria-pressed={room.micOn}
            onClick={() => void toggleMic()}
            className="relative"
          >
            <Mic className="size-[26px] drop-shadow-md" />
            {!room.micOn && <span className="absolute inset-y-0 start-1/2 w-[3px] -translate-x-1/2 -rotate-45 rounded bg-destructive rtl:translate-x-1/2" aria-hidden />}
          </button>
        )}
        <button type="button" aria-label="الأدوات" onClick={() => setPanel("tools")}><LayoutGrid className="size-[26px] drop-shadow-md" /></button>
        <span className="flex-1" />
        {gameMenuEnabled && <button type="button" aria-label="الألعاب" onClick={() => setPanel("games")}><img src={IMG.gamepad} alt="" className="h-[35px] w-[35px] object-contain" /></button>}
        <button type="button" aria-label="صندوق الهدايا" data-gift-box-trigger onClick={() => { void refreshGameWallet(); setPanel("giftbox"); }}><img src={IMG.gift} alt="" className="size-[30px] object-contain drop-shadow-md" /></button>
      </nav>

      {/* Gift effect */}
      {flights.map((flight) => (
        <GiftFlight key={flight.id} gift={flight.gift} targets={flight.targets} recipientAvatars={flight.recipientAvatars} fast={flight.fast} qty={flight.qty} onFinished={() => finishGiftFlight(flight.id)} />
      ))}

      {combo && panel === null && (
        <ComboButton gift={combo.gift} count={combo.count} seconds={COMBO_SECONDS} onSend={onComboSend} />
      )}

      {/* Panels */}
      {panel === "input" && (
        <div className="absolute inset-0 z-40 flex flex-col justify-end">
          <button type="button" aria-label="إغلاق" className="absolute inset-0 cursor-default" onClick={close} />
          <form
            className="relative flex animate-sheet-up items-center gap-3 bg-sheet px-4 py-3"
            onSubmit={(e) => {
              e.preventDefault();
              sendChat();
            }}
          >
            <input
              autoFocus
              aria-label="رسالة"
              placeholder="لندردش"
              maxLength={200}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="min-w-0 flex-1 bg-transparent py-2 text-lg text-sheet-foreground outline-hidden placeholder:text-sheet-muted"
            />
            <button
              type="submit"
              aria-label="إرسال"
              disabled={!draft.trim()}
              className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:bg-sheet-line disabled:text-sheet-muted"
            >
              <Send className="size-5 -scale-x-100" />
            </button>
          </form>
        </div>
      )}
      {panel === "emoji" && <EmojiPanel onClose={close} onPick={onEmoji} />}
      {panel === "giftbox" && <GiftBoxOriginalPanel onClose={close} balance={room.coins} gifts={catalogGifts} recipients={giftBoxRecipients} onSendGift={onSendGift} />}
      {panel === "games" && <GamesPanel onClose={close} title={gameMenuName} backgroundUrl={gamePanelBackgroundUrl} rouletteImageUrl={rouletteGameImageUrl} farmImageUrl={farmGameImageUrl} rouletteEnabled={rouletteGameEnabled} farmEnabled={farmGameEnabled} rouletteTitle={rouletteGameName} farmTitle={farmGameName} onPick={(game) => { close(); setActiveGame(game); }} />}
      {activeGame && <RoomGameFrame
        game={activeGame}
        userId={authUserId}
        userName={user.name}
        userAvatar={user.avatarUrl}
        balance={room.coins}
        sevenWinImageUrl={activeGame === "roulette" && rouletteSevenImageMime.startsWith("image/") ? rouletteSevenImageUrl : null}
        onClose={closeActiveGame}
        onWalletUpdated={refreshGameWallet}
        onOpenWallet={openWalletFromGame}
      />}
      {panel === "mode" && (
        <RoomModeSheet
          current={modeId}
          onClose={close}
          onConfirm={async (m) => {
            if (!canManageRoomSeats) { toast.error("تغيير نمط الغرفة من صلاحية صاحب الغرفة والمشرف فقط"); return; }
            const { error } = await (supabase as any).rpc("set_room_mode", { p_room_id: roomId, p_mode_id: m.id });
            if (error) { toast.error(error.message || "تعذر حفظ نمط الغرفة"); return; }
            if (room.mySeat !== null && room.mySeat > m.seats) mic.stop();
            setRoom((current) => setSeatCount(current, m.seats));
            setModeId(m.id);
            void recordRoomAction("room_mode_changed", null, { modeId: m.id, label: m.label });
            close();
            toast.success(`تم حفظ نمط الغرفة ومزامنته: ${m.label}`);
            void roomSync.refresh().catch((refreshError) => console.warn("Room mode refresh failed", refreshError));
          }}
        />
      )}
      {panel === "tools" && (
        <ToolsPanel onClose={close} onAction={onTool} isPrivate={info.isPrivate} isRoomOwner={isRoomOwner} canManageRoom={canManageRoomSeats} muted={muted} effects={!fx.entry && !fx.gift && !fx.lucky} />
      )}
      {panel === "level" && (
        <LevelPanel
          onClose={close}
          hearts={hearts}
          level={level}
          onHelp={() => toast("أرسل الهدايا داخل الغرفة لرفع مستواها")}
        />
      )}
      {panel === "ranking" && (
        <Sheet label="ترتيب هدايا الغرفة" onClose={close} className="px-4 pb-8 pt-5">
          <h2 className="flex items-center justify-center gap-2 text-lg font-bold text-gold">
            <Trophy className="size-5 fill-gold" aria-hidden /> ترتيب هدايا الغرفة
          </h2>
          <p className="mt-1 text-center text-[11px] text-muted-foreground">حسب قيمة الهدايا المسجلة في هذه الغرفة، بعد استبعاد الهدايا المستردة.</p>
          <ol className="mt-4 space-y-2">
            {roomGiftRanking.length ? roomGiftRanking.map((member, i) => (
              <li key={member.uid} className="flex items-center gap-3 rounded-xl bg-panel-soft px-3 py-2">
                <span className={cn("w-5 text-center font-black", i === 0 ? "text-gold" : "text-foreground/60")} dir="ltr">{i + 1}</span>
                <img src={member.img || IMG.avatar} alt="" className="size-9 rounded-full object-cover" />
                <UserDisplayName name={member.name} uid={member.uid} className="min-w-0 flex-1 text-start text-sm" />
                <span className="flex items-center gap-1 text-sm" dir="ltr">
                  {member.hearts.toLocaleString("en-US")} <Heart className="size-4 fill-heart text-heart" aria-hidden />
                </span>
              </li>
            )) : (
              <li className="rounded-xl bg-panel-soft px-3 py-6 text-center text-sm text-muted-foreground">لا توجد هدايا مسجلة لهذه الغرفة حتى الآن.</li>
            )}
          </ol>
        </Sheet>
      )}
      {cardUser && panel === null && (
        <UserCard
          user={cardUser}
          frame={seatFrames[cardUser.uid] ?? null}
          tag={tag}
          mine={cardUser.uid === authUserId}
          followed={following.includes(cardUser.uid)}
          onClose={() => { setCardSeat(null); setSelectedCardUser(null); }}
          onOpenProfile={() => { const profileId = cardUser.uid; setCardSeat(null); setSelectedCardUser(null); void navigate({ to: "/profile/$userId", params: { userId: profileId } }); }}
          onLeave={leaveMic}
          onFollow={() => void toggleUserFollow(cardUser.uid)}
          onMention={() => {
            setCardSeat(null);
            setDraft(`@${cardUser.name} `);
            setPanel("input");
          }}
          onReport={async (category, details) => {
            const { error } = await (supabase as any).from("user_reports").insert({
              reporter_id: authUserId,
              reported_user_id: cardUser.uid,
              room_id: roomId,
              category,
              details,
              status: "open",
            });
            if (error) {
              toast.error(error.message);
              return false;
            }
            toast.success("تم إرسال البلاغ إلى الإدارة");
            setCardSeat(null);
            setSelectedCardUser(null);
            return true;
          }}
          {...(cardUser.no !== room.mySeat && (authUserId === roomOwnerId || admins.includes(authUserId)) && {
            manage: {
              admin: admins.includes(cardUser.uid),
              canManageAdmins: authUserId === roomOwnerId,
              micMuted: micMuted.includes(cardUser.uid),
              onMute: () => {
                const seat = roomSync.seats.find((row) => row.user_id === cardUser.uid);
                if (!seat) return toast.error("المستخدم ليس على الميك");
                const nextStatus = micMuted.includes(cardUser.uid) ? "occupied" : "muted";
                void (supabase as any).rpc("set_room_seat", { p_room_id: roomId, p_seat_number: seat.seat_number, p_user_id: cardUser.uid, p_seat_status: nextStatus }).then(async ({ error }: { error: { message: string } | null }) => {
                  if (error) return toast.error(error.message);
                  void recordRoomAction(nextStatus === "muted" ? "member_muted" : "member_unmuted", cardUser.uid);
                  toast.success(nextStatus === "muted" ? "تم كتم الميك" : "تم إلغاء كتم الميك");
                  await roomSync.refresh();
                });
              },
              onAdmin: () => {
                if (authUserId !== roomOwnerId) return toast.error("إضافة المشرفين من صلاحية صاحب الغرفة فقط");
                const enabled = !admins.includes(cardUser.uid);
                void (supabase as any).rpc("set_room_admin", { p_room_id: roomId, p_user_id: cardUser.uid, p_enabled: enabled }).then(async ({ error }: { error: { message: string } | null }) => {
                  if (error) return toast.error(error.message);
                  void recordRoomAction(enabled ? "admin_granted" : "admin_revoked", cardUser.uid);
                  toast.success(enabled ? cardUser.name + " أصبح مشرفًا" : cardUser.name + " لم يعد مشرفًا");
                  await roomSync.refresh();
                });
              },
              onUnseat: () => {
                const seat = roomSync.seats.find((row) => row.user_id === cardUser.uid);
                if (!seat) return;
                void (supabase as any).rpc("set_room_seat", { p_room_id: roomId, p_seat_number: seat.seat_number, p_user_id: null, p_seat_status: "available" }).then(async ({ error }: { error: { message: string } | null }) => {
                  if (error) return toast.error(error.message);
                  setCardSeat(null);
                  void recordRoomAction("member_unseated", cardUser.uid);
                  toast.success("تم إنزال " + cardUser.name + " من الميك");
                  await roomSync.refresh();
                });
              },
              onKick: (durationMinutes) => {
                void (async () => {
                  const result = await (supabase as any).rpc("kick_room_member", {
                    p_room_id: roomId, p_user_id: cardUser.uid, p_duration_minutes: durationMinutes,
                  });
                  if (result.error) return toast.error(result.error.message);
                  setCardSeat(null);
                  toast("تم طرد " + cardUser.name + " من الغرفة");
                  await roomSync.refresh();
                })().catch((error) => toast.error(error instanceof Error ? error.message : "تعذر طرد العضو"));
              },
              onBan: () => {
                banFromRoom(cardUser.uid);
                setCardSeat(null);
              },
            },
          })}
        />
      )}
      {panel === "parties" && (
        <PartiesDrawer
          onClose={close}
          onMinimize={() => { close(); onMinimize(); }}
          onExit={() => {
            close();
            void exitRoom();
          }}
        />
      )}
      {panel === "effects" && <EffectsSheet onClose={close} flags={fx} onChange={setFx} />}
      {panel === "frames" && <FramesSheet onClose={close} checked={staticFrames} onChange={setStaticFrames} />}
      {panel === "log" && <RestrictionsSheet onClose={close} logs={roomLogs} />}
      {panel === "chatSettings" && (
        <ChatSettingsSheet
          onClose={close}
          onClear={async () => {
            const { error } = await (supabase as any).rpc("clear_room_chat", { p_room_id: roomId });
            if (error) return toast.error(error.message);
            setMsgs((messages) => messages.filter((message) => message.kind !== "chat"));
            await roomSync.refresh();
            toast.success("تم مسح سجل الشات من قاعدة البيانات");
            close();
          }}
        />
      )}
      {(panel === "info" || panel === "members") && (
        <RoomInfo
          initialView={panel === "members" ? "members" : "main"}
          info={info}
          level={level}
          roomUid={roomSync.room?.room_uid ?? null}
          coverUrl={currentCoverUrl}
          members={members}
          banned={roomSync.bannedMembers}
          kickedMembers={roomKicks}
          onUnkick={unkickRoomMember}
          admins={admins}
          canManageMembers={canManageRoomSeats}
          isOwner={isRoomOwner}
          canEditRoom={isRoomOwner}
          tag={tag}
          onChange={saveRoomInfo}
          onClose={close}
          onBackground={() => setPanel("backgrounds")}
          onCover={pickCover}
          onPrivate={setPrivate}
          onBan={banFromRoom}
          onUnban={unban}
          onMemberClick={(member) => {
            const guest = roomSync.guests.find((item) => item.uid === member.id);
            const profile: CardUser = member.id === authUserId
              ? { no: room.mySeat, name: ME.name, img: IMG.avatar, uid: authUserId, publicId: user.uid, vip: 0, wealth: ME.wealth, city: ME.city, gifts: ME.gifts, fans: ME.fans }
              : guest
                ? { no: seatOf[guest.uid] ?? -1, ...guest }
                : { no: -1, name: member.name, img: member.img, uid: member.id, publicId: member.publicId, vip: 0, wealth: 0, city: "", gifts: 0, fans: 0 };
            setSelectedCardUser(profile);
            setCardSeat(null);
            setPanel(null);
          }}
          onTag={(t) => {
            void (async () => {
              if (!isRoomOwner) return toast.error("تعديل علامة العضو من صلاحية صاحب الغرفة فقط");
              const { data, error } = await (supabase as any).from("rooms")
                .update({ member_tag_text: t.text.trim().slice(0, 16), member_tag_style: t.style })
                .eq("id", roomId).eq("owner_id", authUserId).select("id").maybeSingle();
              if (error || !data) return toast.error(error?.message ?? "لم يتم حفظ علامة العضو");
              setTag({ text: t.text.trim().slice(0, 16), style: t.style });
              await roomSync.refresh();
              toast.success("تم حفظ علامة العضو وربطها بأعضاء الغرفة");
            })();
          }}
        />
      )}
      {askPassword && <PasswordDialog onClose={() => setAskPassword(false)} onConfirm={lockRoom} />}
      {panel === "backgrounds" && (
        <BackgroundPage
          coins={room.coins}
          current={bgId}
          customUrl={customBg}
          onPick={pickBg}
          onCustom={customBgPick}
          onClose={close}
        />
      )}
      {panel === "music" && (
        <MusicSheet
          onClose={close}
          tracks={tracks}
          playing={playing}
          userId={authUserId}
          onAdd={addTracks}
          onToggle={toggleRoomTrack}
          onRemove={removeTrack}
        />
      )}

      {inviteSeat !== null && (
        <InviteSheet
          seatNo={inviteSeat}
          people={offMic}
          onClose={closeInvite}
          onInvite={(g) => {
            void roomSync.inviteToSeat(g.uid, inviteSeat - 1).then(() => {
              setInviteSeat(null);
              toast.success(`تمت دعوة ${g.name} على الميك`);
            }).catch((error) => toast.error(error instanceof Error ? error.message : "تعذرت دعوة المستخدم إلى الميك"));
          }}
        />
      )}
      {seatForMenu && (
        <SeatMenu
          locked={seatForMenu.locked}
          canManageSeats={canManageRoomSeats}
          onClose={() => setSeatMenu(null)}
          onInvite={() => {
            setSeatMenu(null);
            if (seatForMenu.locked) toast("المقعد مغلق، افتحه أولاً");
            else setInviteSeat(seatForMenu.no);
          }}
          onLock={() => {
            void supabase.rpc("set_room_seat", { p_room_id: roomId, p_seat_number: seatForMenu.no - 1, p_user_id: null, p_seat_status: seatForMenu.locked ? "available" : "locked" }).then(async ({ error }) => {
              if (error) return toast.error(error.message);
              setSeatMenu(null);
              await roomSync.refresh();
            });
          }}
          onMove={() => {
            if (seatForMenu.locked) toast("المقعد مغلق، افتحه أولاً");
            else void roomSync.moveToSeat(seatForMenu.no - 1)
              .then(() => setRoom((r) => takeSeat(r, seatForMenu.no)))
              .catch((error) => toast.error(error instanceof Error ? error.message : "تعذر تبديل الميك"));
            setSeatMenu(null);
          }}
        />
      )}
      <span className="sr-only" aria-live="polite">
        <Coin /> {room.coins}
      </span>
    </main>
  );
}
