import {
  Flag,
  Flame,
  Heart,
  History,
  Home,
  LayoutGrid,
  Lock,
  Mail,
  MessageCircleMore,
  Mic,
  MicOff,
  Power,
  Send,
  Smile,
  Trophy,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { useMic } from "@/hooks/use-mic";
import { useRoomSync } from "@/hooks/use-room-sync";
import {
  buy,
  createRoom,
  isLuxuryGift,
  giftTier,
  leaveSeat,
  vacateSeat,
  ranking,
  resetHearts,
  roomLevel,
  sendGiftToMany,
  setMic,
  setSeatCount,
  takeSeat,
  totalHearts,
  type Seat,
} from "@/lib/room";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { fetchBadge, fetchEntries, fetchFrame, fetchIsAdmin, type ProfileCatalogAsset } from "@/lib/rooms-data";
import { AvatarFrame } from "@/components/rooms/bits";
import { vipLevel } from "@/lib/vip-catalog";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";

import { ANNOUNCEMENT, BACKGROUNDS, CUSTOM_BG_PRICE, DEFAULT_MODE, DEFAULT_TAG, FRAMED_VIP, GUESTS, IMG, LEVELS, LUXURY_GIFT_MIN, LUXURY_TIERS, ME, setRoomUser, OFF_MIC, ROOM_MODES, type Background, type Gift, type Guest, type RoomIdentity } from "./data";
import {
  Coin,
  EmojiPanel,
  GamesPanel,
  GiftBanner,
  GiftFlight,
  GameEmbedPanel,
  GiftsPanel,
  ComboButton,
  InboxPanel,
  LevelPanel,
  PartiesDrawer,
  SeatMenu,
  Sprite,
  ToolsPanel,
  type Recipient,
  type GiftBagItem,
  type ToolAction,
} from "./panels";

import { PkSheet, PkTimer, RoomModeSheet } from "./fun-panels";
import { Sheet } from "./panels";
import { PasswordDialog, RoomEntryPasswordDialog, RoomInfo, TagBadge, type Member, type RoomInfoState } from "./info-pages";
import { UserCard, type CardUser } from "./user-card";
import { InviteSheet } from "./invite-sheet";
import { WorldGiftBanner, type Broadcast } from "./world-banner";
import { GameWinTicker, type GameWinBarConfig, type GameWinEvent } from "./game-win-ticker";
import { BackgroundPage, FramesPage, MusicSheet, type Track } from "./room-pages";
import {
  ChatSettingsSheet,
  ConfirmDialog,
  CounterSheet,
  EffectsSheet,
  FramesSheet,
  RestrictionsSheet,
  VideoDialog,
  type EffectFlags,
} from "./tool-panels";

type Panel =
  | null | "emoji" | "games" | "gifts" | "tools" | "level" | "ranking" | "parties" | "input" | "info" | "inbox"
  | "mode" | "pk" | "effects" | "frames" | "log" | "chatSettings" | "counter" | "request" | "video" | "backgrounds" | "coverFrames" | "music" | "roulette" | "farmWheel";
type Msg = { id: number; kind: "system" | "share" | "join" | "chat" | "gift" | "lucky"; text: string; senderId?: string; senderName?: string };
type Tab = "all" | "chat" | "gift" | "system";
type GiftBarSection = "static" | "animated" | "lucky";
type GiftBarConfig = { url: string; mime: string; width: number; height: number; durationMs: number; offset: number; vertical: "top" | "center" | "bottom"; horizontal: "left" | "right" | "center" };
type RoomGiftBarState = { id: number; section: GiftBarSection; giftName: string; giftUrl: string; giftMime: string; senderName: string; receiverNames: string[]; count: number };
/** How long the repeat-send button stays after a gift. */
const COMBO_SECONDS = 5;

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "chat", label: "الدردشة" },
  { id: "gift", label: "الهدايا" },
  { id: "system", label: "النظام / الرسمي" },
];

function SofaIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M7 5h10a3 3 0 0 1 3 3v2.2a2.5 2.5 0 0 0-2 2.45V14H6v-1.35a2.5 2.5 0 0 0-2-2.45V8a3 3 0 0 1 3-3Z" />
      <path d="M3.5 11.5A1.5 1.5 0 0 1 5 13v2h14v-2a1.5 1.5 0 0 1 3 0v4a1 1 0 0 1-1 1h-1v1.2a.8.8 0 0 1-1.6 0V18H5.6v1.2a.8.8 0 0 1-1.6 0V18H3a1 1 0 0 1-1-1v-4a1.5 1.5 0 0 1 1.5-1.5Z" />
    </svg>
  );
}

/** A seated person's photo: the winged VIP frame for top VIPs, a gold ring for everyone else. */
function SeatPhoto({ src, name, vip, frame }: { src: string; name: string; vip: number; frame?: ProfileCatalogAsset | null }) {
  if (frame) {
    return (
      <span className="absolute -inset-[8%] block overflow-visible rounded-full">
        <img src={src} alt={name} className="absolute inset-[10%] z-0 size-[80%] rounded-full object-cover" />
        <AvatarFrame asset={frame} />
      </span>
    );
  }
  if (vip < FRAMED_VIP) {
    return (
      <span className="gold-ring absolute -inset-[8%] block rounded-full p-[2px]">
        <img src={src} alt={name} className="size-full rounded-full object-cover" />
      </span>
    );
  }
  return (
    <span className="pointer-events-none absolute -inset-[8%] block">
      <img src={src} alt={name} className="absolute inset-[10%] size-[80%] rounded-full object-cover" />
      <img src={IMG.vipFrame} alt="" className="absolute inset-0 size-full object-contain drop-shadow-md" />
    </span>
  );
}

function SeatView({
  seat,
  guest,
  compact,
  mine,
  guestAdmin,
  guestMuted,
  micOn,
  speaking,
  staticFrame,
  frame,
  emoji,
  emojiAsset,
  showHearts,
  onClick,
}: {
  seat: Seat;
  guest: Guest | undefined;
  compact: boolean;
  mine: boolean;
  guestAdmin: boolean;
  guestMuted: boolean;
  micOn: boolean;
  speaking: boolean;
  staticFrame: boolean;
  frame?: ProfileCatalogAsset | null;
  emoji: string | null;
  emojiAsset?: { url: string } | null;
  showHearts: boolean;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={onClick}
        data-seat={seat.no}
        aria-label={mine ? "مقعدي" : guest ? `ملف ${guest.name}` : `المقعد ${seat.no}${seat.locked ? " مغلق" : ""}`}
        className={cn("relative flex items-center justify-center rounded-full", compact ? "size-12" : "size-14")}
      >
        {mine && micOn && speaking && !staticFrame && (
          <>
            <span className="absolute inset-0 animate-mic-ripple rounded-full border-2 border-mint" />
            <span className="absolute inset-0 animate-mic-ripple rounded-full border-2 border-mint [animation-delay:0.5s]" />
          </>
        )}
        {mine || guest ? (
          <SeatPhoto src={mine ? IMG.avatar : (guest?.img ?? "")} name={mine ? ME.name : (guest?.name ?? "")} vip={mine ? ME.vip : (guest?.vip ?? 0)} frame={frame} />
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
        {mine && !micOn && (
          <span className="absolute -bottom-1 flex items-center gap-1 whitespace-nowrap rounded-full bg-black/80 px-1.5 py-px text-[9px] text-white shadow ring-1 ring-white/20">
            <MicOff className="size-3 text-white/85 opacity-80" aria-label="الميك مغلق" />
          </span>
        )}
        {guest && (guestAdmin || guestMuted) && (
          <span className="absolute -bottom-1 flex items-center gap-1 whitespace-nowrap rounded-full bg-black/80 px-1.5 py-px text-[9px] text-white shadow ring-1 ring-white/20">
            {guestAdmin && "مشرف"} {guestMuted && <MicOff className="size-3 text-white/85 opacity-80" aria-label="الميك مكتوم" />}
          </span>
        )}
        {mine && emoji && (emojiAsset ? <img src={emojiAsset.url} alt="" className="absolute inset-0 m-auto size-12 animate-pop-in object-contain" /> : <span className="absolute inset-0 flex animate-pop-in items-center justify-center text-4xl">{emoji}</span>)}
      </button>
      {(() => {
        const displayVip = mine ? ME.vip : (guest?.vip ?? 0);
        const hue = displayVip > 0 ? vipLevel(displayVip).hue : 0;
        return (
          <p className={cn("flex max-w-full items-center gap-1 px-1 py-0.5 leading-[14px] text-white", compact ? "mt-1 text-[10px]" : "mt-1.5 text-[11px]")}>
            {mine && <Home className="size-3 shrink-0 fill-gold text-primary" aria-hidden />}
            <span
              className={cn("truncate", displayVip > 0 && "vip-name")}
              style={displayVip > 0 ? { backgroundImage: `linear-gradient(90deg,hsl(${hue} 96% 82%),hsl(${(hue + 65) % 360} 96% 72%),hsl(${(hue + 135) % 360} 96% 84%),hsl(${hue} 96% 82%))` } : undefined}
              dir={mine || guest ? "rtl" : "ltr"}
            >
              {mine ? ME.name : (guest?.name ?? `No.${seat.no}`)}
            </span>
          </p>
        );
      })()}
      {showHearts && (
        <span dir="ltr" className={cn("flex h-3 w-[43px] items-center justify-between rounded-full bg-panel/35 ps-2.5 text-[9px] leading-none", compact ? "mt-0.5" : "mt-1")}>
          <span>{seat.hearts}</span>
          <Heart className="heart-3d size-3.5 fill-heart text-heart" aria-hidden />
        </span>
      )}
    </div>
  );
}

/** Only announce real gift sends from the live room; no seeded/demo winners or gifts. */
function WinBanner({ own }: { own: Broadcast | null }) {
  return own ? <WorldGiftBanner key={own.id} item={own} /> : null;
}

export function Room({ roomId, user, authUserId, roomOwnerId, onExitRoom }: { roomId: string; user: RoomIdentity; authUserId: string; roomOwnerId: string; onExitRoom: () => void }) {
  setRoomUser(user);
  const navigate = useNavigate();
  // Initialize the room subscription before reading any of its state below.
  const [entryPassword, setEntryPassword] = useState<string | null>(null);
  const roomSync = useRoomSync(roomId, authUserId, entryPassword);
  const [room, setRoom] = useState(() =>
    setSeatCount(createRoom(user.coins, GUESTS.filter((g) => g.seat !== OFF_MIC).map((g) => g.seat)), ROOM_MODES.find((m) => m.id === DEFAULT_MODE)?.seats ?? 8),
  );
  const [modeId, setModeId] = useState(DEFAULT_MODE);
  const [pk, setPk] = useState<{ endsAt: number; size: string } | null>(null);
  const [giftTo, setGiftTo] = useState<number[] | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [seatMenu, setSeatMenu] = useState<number | null>(null);
  const [cardSeat, setCardSeat] = useState<number | null>(null);
  const [selectedCardUser, setSelectedCardUser] = useState<CardUser | null>(null);
  const [following, setFollowing] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [msgs, setMsgs] = useState<Msg[]>([
    { id: 1, kind: "system", text: ANNOUNCEMENT },
    { id: 2, kind: "share", text: "أبلغ المعجبين للمساعدة في جعل الغرفة أكثر شعبية" },
    { id: 3, kind: "join", text: `${ME.name} دخل الغرفة` },
  ]);
  const [info, setInfo] = useState<RoomInfoState>({
    name: user.roomName,
    topic: "تعالوا إلى الميكروفون معًا وتحدثوا بحرية",
    notice: "",
    isPrivate: false,
  });
  const [fx, setFx] = useState<EffectFlags>({ entry: false, gift: false, lucky: false });
  const [staticFrames, setStaticFrames] = useState(false);
  const [ownersOnly, setOwnersOnly] = useState(false);
  const [requestMode, setRequestMode] = useState(false);
  const [askPassword, setAskPassword] = useState(false);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const banned = roomSync.banned;
  const [tag, setTag] = useState(DEFAULT_TAG);
  const [seatOf, setSeatOf] = useState<Record<string, number | null>>(() => Object.fromEntries(GUESTS.map((g) => [g.uid, g.seat === OFF_MIC ? null : g.seat])));
  const [admins, setAdmins] = useState<string[]>([]);
  const [canManageRoomSettings, setCanManageRoomSettings] = useState(false);
  const micMuted = roomSync.seats.filter((seat) => seat.seat_status === "muted" && seat.user_id).map((seat) => seat.user_id as string);
  const [kicked, setKicked] = useState<string[]>([]);
  const [muted, setMuted] = useState(false);
  const [showHearts, setShowHearts] = useState(true);
  const [bgId, setBgId] = useState("default");
  const [ownedBgs, setOwnedBgs] = useState<string[]>(["default"]);
  const [customBg, setCustomBg] = useState<string | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playing, setPlaying] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const trackId = useRef(0);
  const currentTrack = tracks.find((t) => t.id === playing)?.url;
  const [unread, setUnread] = useState(1);
  const [followed, setFollowed] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [seatEmoji, setSeatEmoji] = useState<string | null>(null);
  const [flights, setFlights] = useState<{ id: number; gift: Gift; targets: number[]; fast: boolean; qty: number }[]>([]);
  const flightId = useRef(0);
  const giftQueue = useRef<{ gift: Gift; targets: number[]; fast: boolean; qty: number }[]>([]);
  const giftFlightActive = useRef(false);
  const [seatFrames, setSeatFrames] = useState<Record<string, ProfileCatalogAsset | null>>({});
  const [seatBadges, setSeatBadges] = useState<Record<string, ProfileCatalogAsset | null>>({});
  const [gameWin, setGameWin] = useState<GameWinEvent | null>(null);
  const [roomGiftBar, setRoomGiftBar] = useState<RoomGiftBarState | null>(null);
  const [giftDisplayConfig, setGiftDisplayConfig] = useState<Record<GiftBarSection, GiftBarConfig>>({
    static: { url: "", mime: "", width: 360, height: 80, durationMs: 10000, offset: 76, vertical: "bottom", horizontal: "center" },
    animated: { url: "", mime: "", width: 360, height: 80, durationMs: 10000, offset: 76, vertical: "center", horizontal: "center" },
    lucky: { url: "", mime: "", width: 360, height: 80, durationMs: 15000, offset: 76, vertical: "center", horizontal: "center" },
  });
  const giftDisplayConfigRef = useRef(giftDisplayConfig);
  giftDisplayConfigRef.current = giftDisplayConfig;
  const giftBarTimer = useRef<number | null>(null);
  useEffect(() => () => { if (giftBarTimer.current !== null) window.clearTimeout(giftBarTimer.current); }, []);
  const [gameWinConfig, setGameWinConfig] = useState<{ roulette: GameWinBarConfig; farmWheel: GameWinBarConfig; farmWheelImageUrl: string }>({
    roulette: { enabled: true, url: "", mime: "", speed: 1, width: 360, height: 48, durationMs: 7000, minCoins: 1_000_000 },
    farmWheel: { enabled: true, url: "", mime: "", speed: 1, width: 360, height: 56, durationMs: 10000, minCoins: 1_000_000 },
    farmWheelImageUrl: "",
  });
  const gameWinConfigRef = useRef(gameWinConfig);
  gameWinConfigRef.current = gameWinConfig;
  const entryTimer = useRef<number | null>(null);
  useEffect(() => () => { if (entryTimer.current !== null) window.clearTimeout(entryTimer.current); }, []);
  const playedEntryUsers = useRef<Set<string>>(new Set());
  const [entryQueue, setEntryQueue] = useState<Guest[]>([]);
  const finishEntry = (uid: string) => {
    setEntryEffect((current) => current?.guest.uid === uid ? null : current);
    setEntryQueue((queue) => queue[0]?.uid === uid ? queue.slice(1) : queue);
  };
  const [banner, setBanner] = useState<{ gift: Gift; targets: number[]; total: number } | null>(null);
  const [inviteSeat, setInviteSeat] = useState<number | null>(null);
  const [cast, setCast] = useState<Broadcast | null>(null);
  const [combo, setCombo] = useState<{ gift: Gift; qty: number; targets: number[]; count: number; msgId: number } | null>(null);
  const [draft, setDraft] = useState("");
  const [inboxPeerId, setInboxPeerId] = useState<string | undefined>(undefined);
  const idRef = useRef(3);
  const listRef = useRef<HTMLDivElement>(null);
  const mic = useMic(roomId, authUserId, roomSync.ready && !roomSync.passwordRequired && !roomSync.syncError && roomSync.guests.some((guest) => guest.uid === authUserId));

  useEffect(() => {
    let active = true;
    if (!authUserId || !roomId) { setFollowed(false); return; }
    void (supabase as any).from("room_follows").select("room_id")
      .eq("user_id", authUserId).eq("room_id", roomId).maybeSingle()
      .then(({ data, error }: any) => {
        if (error) throw error;
        if (active) setFollowed(!!data);
      })
      .catch((error: unknown) => console.warn("[room-follow] Could not load follow state", error));
    return () => { active = false; };
  }, [authUserId, roomId]);

  const toggleFollowRoom = async () => {
    if (followBusy || !authUserId) return;
    setFollowBusy(true);
    const next = !followed;
    try {
      const query = (supabase as any).from("room_follows");
      const { error } = next
        ? await query.insert({ user_id: authUserId, room_id: roomId })
        : await query.delete().eq("user_id", authUserId).eq("room_id", roomId);
      if (error && error.code !== "23505") throw error;
      setFollowed(next || error?.code === "23505");
      toast.success(next ? "تم حفظ الغرفة في قائمة المتابعة" : "تم إلغاء متابعة الغرفة");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تحديث متابعة الغرفة");
    } finally {
      setFollowBusy(false);
    }
  };
  const [catalogGifts, setCatalogGifts] = useState<Gift[]>([]);
  const [giftBag, setGiftBag] = useState<GiftBagItem[]>([]);
  const [giftBoxBackground, setGiftBoxBackground] = useState("");
  const [emojiAssets, setEmojiAssets] = useState<{ id: string; title: string; url: string }[]>([]);
  const [entryEffect, setEntryEffect] = useState<{ guest: Guest; asset: ProfileCatalogAsset } | null>(null);
  const previousRoomMemberIds = useRef<Set<string> | null>(null);
  const seenGiftEvents = useRef<{ initialized: boolean; ids: Set<string> }>({ initialized: false, ids: new Set() });

  useEffect(() => {
    let active = true;
    const loadGiftBoxBackground = async () => {
      const db = supabase as any;
      const { data: setting, error: settingError } = await db.from("app_settings")
        .select("value").eq("key", "room_ui_assets").maybeSingle();
      if (settingError) throw settingError;
      const config = setting?.value && typeof setting.value === "object" ? setting.value : {};
      const assetId = typeof config.gift_box_bg === "string" ? config.gift_box_bg : "";
      if (!assetId) { if (active) setGiftBoxBackground(""); return; }
      const { data: asset, error: assetError } = await db.from("app_assets")
        .select("storage_path,mime_type").eq("id", assetId).eq("is_active", true).maybeSingle();
      if (assetError) throw assetError;
      if (!asset?.storage_path) { if (active) setGiftBoxBackground(""); return; }
      const { data: signed, error: signedError } = await supabase.storage.from("app-assets")
        .createSignedUrl(asset.storage_path, 604800);
      if (signedError) throw signedError;
      if (active) setGiftBoxBackground(signed.signedUrl || "");
    };
    void loadGiftBoxBackground().catch((error) => console.warn("[gift-box] Could not load original gift-box artwork", error));
    const channel = supabase.channel("room-gift-box-artwork")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings", filter: "key=eq.room_ui_assets" }, () => {
        void loadGiftBoxBackground().catch((error) => console.warn("[gift-box] Live artwork refresh failed", error));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, () => {
        void loadGiftBoxBackground().catch(() => undefined);
      })
      .subscribe();
    return () => { active = false; void supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    let active = true;
    const loadEmojiAssets = async () => {
      const { data, error } = await (supabase as any).from("app_assets")
        .select("id,title,storage_path,mime_type")
        .eq("category", "other")
        .eq("section", "emoji")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .limit(60);
      if (error) throw error;
      const paths = (data ?? []).map((asset: any) => asset.storage_path).filter(Boolean);
      const signed = paths.length
        ? await supabase.storage.from("app-assets").createSignedUrls(paths, 604800)
        : { data: [], error: null };
      if (signed.error) throw signed.error;
      const urlByPath = new Map((signed.data ?? []).map((item: any) => [item.path, item.signedUrl]));
      const next = (data ?? []).flatMap((asset: any) => {
        const url = urlByPath.get(asset.storage_path);
        return url ? [{ id: asset.id, title: asset.title || "إيموجي", url }] : [];
      });
      if (active) setEmojiAssets(next);
    };
    void loadEmojiAssets().catch((error) => {
      if (active) toast.error(error instanceof Error ? error.message : "تعذر تحميل الإيموجي");
    });
    const channel = supabase.channel("room-emoji-assets")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, () => {
        void loadEmojiAssets().catch(() => undefined);
      })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, []);
  useEffect(() => {
    if (panel !== "gifts" || !authUserId) return;
    let active = true;
    const loadGiftBag = async () => {
      try {
        const db = supabase as any;
        const { data: owned, error: ownedError } = await db.from("user_items")
          .select("catalog_id,quantity,expires_at")
          .eq("user_id", authUserId)
          .gt("quantity", 0)
          .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);
        if (ownedError) throw ownedError;
        const ids = [...new Set((owned ?? []).map((row: any) => row.catalog_id).filter(Boolean))] as string[];
        if (!ids.length) { if (active) setGiftBag([]); return; }
        const { data: catalog, error: catalogError } = await db.from("app_catalog")
          .select("id,name,price,asset_id,metadata")
          .eq("kind", "gift").eq("enabled", true).in("id", ids);
        if (catalogError) throw catalogError;
        const assetIds = [...new Set((catalog ?? []).map((item: any) => item.asset_id).filter(Boolean))] as string[];
        if (!assetIds.length) { if (active) setGiftBag([]); return; }
        const [{ data: assets, error: assetsError }, { data: controls, error: controlsError }] = await Promise.all([
          db.from("app_assets").select("id,storage_path,mime_type").eq("is_active", true).in("id", assetIds),
          db.from("asset_presentation_controls").select("asset_id,duration_ms,animation_speed").in("asset_id", assetIds),
        ]);
        if (assetsError) throw assetsError;
        if (controlsError) throw controlsError;
        const paths = (assets ?? []).map((asset: any) => asset.storage_path).filter(Boolean);
        const { data: signed, error: signedError } = paths.length
          ? await supabase.storage.from("app-assets").createSignedUrls(paths, 604800)
          : { data: [], error: null };
        if (signedError) throw signedError;
        const urlByPath = new Map((signed ?? []).map((item: any) => [item.path, item.signedUrl]));
        const assetById = new Map((assets ?? []).map((asset: any) => [asset.id, asset]));
        const controlById = new Map((controls ?? []).map((control: any) => [control.asset_id, control]));
        const ownedQuantityById = new Map<string, number>();
        for (const row of owned ?? []) {
          const catalogId = String((row as any).catalog_id ?? "");
          if (!catalogId) continue;
          ownedQuantityById.set(catalogId, (ownedQuantityById.get(catalogId) ?? 0) + Math.max(0, Number((row as any).quantity ?? 0)));
        }
        const next = (catalog ?? []).flatMap((item: any) => {
          const asset: any = assetById.get(item.asset_id);
          const imageUrl = asset ? urlByPath.get(asset.storage_path) : null;
          const quantity = ownedQuantityById.get(item.id) ?? 0;
          const control: any = controlById.get(item.asset_id);
          if (!asset || !imageUrl || quantity <= 0) return [];
          return [{
            id: item.id, catalogId: item.id, name: item.name, price: Number(item.price ?? 0),
            imageUrl, mediaType: asset.mime_type ?? "", section: "gifts" as const,
            durationMs: Number(control?.duration_ms ?? item.metadata?.duration_ms ?? 0),
            animationSpeed: Number(control?.animation_speed ?? item.metadata?.animation_speed ?? 1),
            quantity,
          }];
        });
        if (active) setGiftBag(next);
      } catch (error) {
        console.warn("[gift-bag] Could not load owned gifts", error);
        if (active) setGiftBag([]);
      }
    };
    void loadGiftBag();
    const channel = supabase.channel(`gift-bag-sync:${authUserId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_items", filter: `user_id=eq.${authUserId}` }, () => { void loadGiftBag(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_catalog" }, () => { void loadGiftBag(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, () => { void loadGiftBag(); })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [panel, authUserId]);

  useEffect(() => {
    let active = true;
    const db = supabase as any;
    const loadCatalog = async () => {
      const { data: catalog, error } = await db.from("app_catalog")
        .select("id,name,price,asset_id,metadata")
        .eq("kind", "gift")
        .eq("enabled", true)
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
      const { data: presentationRows, error: presentationError } = await db.from("asset_presentation_controls")
        .select("asset_id,duration_ms,animation_speed")
        .in("asset_id", assetIds);
      if (presentationError) throw presentationError;
      const presentationByAssetId = new Map((presentationRows ?? []).map((row: any) => [row.asset_id, row]));
      const paths = (assets ?? []).map((asset: any) => asset.storage_path).filter(Boolean);
      const signed = paths.length ? await supabase.storage.from("app-assets").createSignedUrls(paths, 604800) : { data: [], error: null };
      if (signed.error) throw signed.error;
      const urls = new Map((signed.data ?? []).map((entry: any) => [entry.path, entry.signedUrl]));
      const byId = new Map((assets ?? []).map((asset: any) => [asset.id, asset]));
      const next = (catalog ?? []).flatMap((item: any) => {
        const asset: any = byId.get(item.asset_id);
        const imageUrl = asset ? urls.get(asset.storage_path) : null;
        if (!asset || !imageUrl) return [];
        const presentation: any = presentationByAssetId.get(item.asset_id);
        return [{
          id: item.id,
          catalogId: item.id,
          name: item.name,
          price: Number(item.price ?? 0),
          imageUrl,
          mediaType: asset.mime_type ?? "",
          durationMs: Number(presentation?.duration_ms ?? item.metadata?.duration_ms ?? 0),
          animationSpeed: Number(presentation?.animation_speed ?? item.metadata?.animation_speed ?? 1),
          section: (() => {
            const metadata = item.metadata ?? {};
            const explicit = String(metadata.gift_category ?? metadata.category ?? metadata.section ?? "").toLowerCase();
            const type = String(metadata.type ?? "").toLowerCase();
            const mime = String(asset.mime_type ?? "").toLowerCase();
            if (explicit === "lucky" || type === "lucky") return "lucky" as const;
            if (explicit === "vip" || type === "vip" || Number(metadata.min_vip ?? 0) > 0 || Number(item.price ?? 0) >= 100000) return "vip" as const;
            if (explicit === "normal" || explicit === "ordinary" || type === "static") return "normal" as const;
            const animated = explicit === "animated" || explicit === "luxury" || type === "animated" || metadata.animated === true
              || mime.startsWith("video/") || mime.includes("svga") || mime === "image/gif" || Number(item.price ?? 0) >= 1000;
            return animated ? "gifts" as const : "normal" as const;
          })(),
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
    previousRoomMemberIds.current = currentIds;
    const entering: Guest[] = !previousIds
      ? [{ seat: 0, name: user.name, img: user.avatarUrl, uid: authUserId, vip: user.vip, level: user.level, wealth: user.wealth, city: user.city, gifts: user.gifts, fans: user.fans }]
      : roomSync.guests.filter((guest) => guest.uid !== authUserId && !previousIds.has(guest.uid));
    const fresh = entering.filter((guest) => !playedEntryUsers.current.has(guest.uid));
    for (const guest of fresh) playedEntryUsers.current.add(guest.uid);
    if (fresh.length) setEntryQueue((queue) => [...queue, ...fresh]);
  }, [roomSync.ready, roomSync.guests, authUserId, user.name, user.avatarUrl, user.vip, user.level, user.wealth, user.city, user.gifts, user.fans]);

  useEffect(() => {
    if (entryEffect || entryQueue.length === 0) return;
    let active = true;
    const nextEntry = entryQueue[0];
    void fetchEntries(nextEntry.uid).then((assets) => {
      if (!active) return;
      if (!assets[0]) {
        setEntryQueue((queue) => queue.slice(1));
        return;
      }
      setEntryEffect({ guest: nextEntry, asset: assets[0] });
    }).catch((error) => {
      console.warn("[room-entry] Could not load entrance asset", error);
      if (active) setEntryQueue((queue) => queue.slice(1));
    });
    return () => { active = false; };
  }, [entryQueue, entryEffect]);

  useEffect(() => {
    if (!entryEffect) return;
    const durationMs = Math.max(1000, Math.min(60000, Number(entryEffect.asset.durationMs) || 4500));
    const timer = window.setTimeout(() => {
      finishEntry(entryEffect.guest.uid);
    }, durationMs);
    entryTimer.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (entryTimer.current === timer) entryTimer.current = null;
    };
  }, [entryEffect]);

  const frameUsersKey = [authUserId, ...roomSync.guests.map((guest) => guest.uid)].filter(Boolean).sort().join("|");
  useEffect(() => {
    let active = true;
    const loadGameWinConfig = async () => {
      const { data: settings, error } = await (supabase as any).from("app_settings")
        .select("key,value").in("key", ["room_gift_bars", "roulette_game", "farm_wheel_game", "gift_display"]);
      if (error) throw error;
      const values = new Map((settings ?? []).map((row: any) => [row.key, row.value]));
      const objectValue = (key: string): Record<string, any> => {
        const value = values.get(key);
        return value && typeof value === "object" && !Array.isArray(value) ? value : {};
      };
      const bars = objectValue("room_gift_bars");
      const farmGame = objectValue("farm_wheel_game");
      const assetIds = [...new Set([
        bars.roulette_win_bar_asset_id,
        bars.farm_wheel_win_bar_asset_id,
        farmGame.image_asset_id,
        objectValue("gift_display").video_bar_static_asset_id,
        objectValue("gift_display").video_bar_animated_asset_id,
        objectValue("gift_display").video_bar_lucky_asset_id,
      ].filter((id): id is string => typeof id === "string" && !!id))];
      if (!assetIds.length) return;
      const [assetsResult, presentationResult] = await Promise.all([
        (supabase as any).from("app_assets").select("id,storage_path,mime_type").in("id", assetIds).eq("is_active", true),
        (supabase as any).from("asset_presentation_controls").select("asset_id,duration_ms,animation_speed").in("asset_id", assetIds),
      ]);
      if (assetsResult.error) throw assetsResult.error;
      if (presentationResult.error) throw presentationResult.error;
      const assets = assetsResult.data ?? [];
      const paths = assets.map((asset: any) => asset.storage_path).filter(Boolean);
      const signed = paths.length ? await supabase.storage.from("app-assets").createSignedUrls(paths, 604800) : { data: [], error: null };
      if (signed.error) throw signed.error;
      const urlByPath = new Map((signed.data ?? []).map((item: any) => [item.path, item.signedUrl]));
      const assetById = new Map(assets.map((asset: any) => [asset.id, asset]));
      const urlFor = (id: unknown) => {
        if (typeof id !== "string") return "";
        const asset = assetById.get(id) as any;
        return asset ? String(urlByPath.get(asset.storage_path) || "") : "";
      };
      const presentationById = new Map((presentationResult.data ?? []).map((item: any) => [item.asset_id, item]));
      const giftDisplay = objectValue("gift_display");
      const makeGiftBarConfig = (section: GiftBarSection): GiftBarConfig => {
        const prefix = `video_bar_${section}`;
        const assetId = giftDisplay[`${prefix}_asset_id`];
        const vertical = String(giftDisplay[`${prefix}_vertical`] ?? (section === "static" ? "bottom" : "center"));
        const horizontal = String(giftDisplay[`${prefix}_horizontal`] ?? "center");
        const seconds = section === "lucky" ? 15 : 10;
        return {
          url: urlFor(assetId),
          mime: String((assetById.get(assetId) as any)?.mime_type || ""),
          width: Math.max(180, Math.min(520, Number(giftDisplay[`${prefix}_width`] ?? 360))),
          height: Math.max(38, Math.min(120, Number(giftDisplay[`${prefix}_height`] ?? 80))),
          durationMs: Math.max(1000, Math.min(30000, Number(giftDisplay[`${prefix}_duration_seconds`] ?? seconds) * 1000)),
          offset: Math.max(0, Math.min(240, Number(giftDisplay[`${prefix}_offset`] ?? 76))),
          vertical: vertical === "bottom" || vertical === "center" ? vertical : "top",
          horizontal: horizontal === "left" || horizontal === "right" ? horizontal : "center",
        };
      };
      const makeConfig = (kind: "roulette" | "farmWheel"): GameWinBarConfig => {
        const key = kind === "roulette" ? "roulette" : "farm_wheel";
        const assetId = bars[`${key}_win_bar_asset_id`];
        const presentation = presentationById.get(assetId) as any;
        const durationSeconds = Number(bars[`${key}_win_bar_duration_seconds`] ?? (kind === "roulette" ? 7 : 10));
        return {
          enabled: bars[`${key}_win_bar_enabled`] !== false,
          url: urlFor(assetId),
          mime: String((assetById.get(assetId) as any)?.mime_type || ""),
          speed: Math.max(0.25, Math.min(4, Number(bars[`${key}_win_bar_speed`] ?? presentation?.animation_speed ?? 1) || 1)),
          width: Math.max(180, Math.min(520, Number(bars[`${key}_win_bar_width`] ?? 360) || 360)),
          height: Math.max(36, Math.min(kind === "roulette" ? 120 : 160, Number(bars[`${key}_win_bar_height`] ?? (kind === "roulette" ? 48 : 56)) || (kind === "roulette" ? 48 : 56))),
          durationMs: Math.max(1000, Math.min(60000, Number(presentation?.duration_ms ?? durationSeconds * 1000) || durationSeconds * 1000)),
          minCoins: Math.max(1, Math.floor(Number(bars[`${key}_win_min_coins`] ?? 1) || 1)),
        };
      };
      if (!active) return;
      setGiftDisplayConfig({
        static: makeGiftBarConfig("static"),
        animated: makeGiftBarConfig("animated"),
        lucky: makeGiftBarConfig("lucky"),
      });
      setGameWinConfig({
        roulette: makeConfig("roulette"),
        farmWheel: makeConfig("farmWheel"),
        farmWheelImageUrl: urlFor(farmGame.image_asset_id),
      });
    };
    void loadGameWinConfig().catch((error) => console.warn("[room-win-bars] Could not load original win bar settings", error));
    const channel = supabase.channel("room-game-win-bar-settings")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings", filter: "key=in.(room_gift_bars,roulette_game,farm_wheel_game,gift_display)" }, () => {
        void loadGameWinConfig().catch((error) => console.warn("[room-win-bars] Live settings refresh failed", error));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, () => {
        void loadGameWinConfig().catch((error) => console.warn("[room-win-bars] Live asset refresh failed", error));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "asset_presentation_controls" }, () => {
        void loadGameWinConfig().catch((error) => console.warn("[room-win-bars] Live presentation refresh failed", error));
      })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const queue: GameWinEvent[] = [];
    const seen = new Set<string>();
    let showing = false;
    let activeKey = "";
    let pendingKey = "";
    let pendingEvent: GameWinEvent | null = null;
    let timer: number | undefined;
    const keyOf = (event: GameWinEvent) => `${event.game}:${event.round_id || event.id}:${event.user_id}:${event.outcome}`;
    const pump = () => {
      if (!active || showing || queue.length === 0) return;
      const next = queue.shift();
      if (!next) return;
      showing = true;
      pendingEvent = next;
      pendingKey = keyOf(next);
      const eventAt = next.created_at ? Date.parse(next.created_at) : Date.now();
      const waitForStop = next.game === "farmWheel" && Number.isFinite(eventAt)
        ? Math.max(0, eventAt + 5000 - Date.now())
        : 0;
      timer = window.setTimeout(() => {
        if (!active) return;
        const displayEvent = pendingEvent ?? next;
        activeKey = keyOf(displayEvent);
        pendingEvent = null;
        pendingKey = "";
        setGameWin(displayEvent);
        timer = window.setTimeout(() => {
          if (!active) return;
          setGameWin(null);
          activeKey = "";
          showing = false;
          pump();
        }, gameWinConfigRef.current[next.game === "roulette77" ? "roulette" : "farmWheel"].durationMs);
      }, waitForStop);
    };
    const enqueue = (game: GameWinEvent["game"], row: any) => {
      const payout = Math.max(0, Number(row?.payout) || 0);
      const config = gameWinConfigRef.current[game === "roulette77" ? "roulette" : "farmWheel"];
      if (!row?.id || !row?.user_id || !config.enabled || payout < config.minCoins) return;
      const event: GameWinEvent = {
        id: String(row.id),
        game,
        round_id: row.round_id ? String(row.round_id) : undefined,
        user_id: String(row.user_id),
        user_name: String(row.user_name || "لاعب"),
        avatar_url: String(row.avatar_url || ""),
        outcome: String(row.outcome || ""),
        payout,
        created_at: row.created_at ? String(row.created_at) : undefined,
      };
      const key = keyOf(event);
      if (seen.has(key)) {
        const queuedIndex = queue.findIndex((item) => keyOf(item) === key);
        if (queuedIndex >= 0) {
          const queued = queue[queuedIndex];
          if (queued) queue[queuedIndex] = { ...queued, payout: queued.payout + payout };
        } else if (pendingKey === key && pendingEvent) {
          pendingEvent = { ...pendingEvent, payout: pendingEvent.payout + payout };
        } else if (activeKey === key) {
          setGameWin((current) => current && keyOf(current) === key
            ? { ...current, payout: current.payout + payout }
            : current);
        }
        return;
      }
      seen.add(key);
      if (seen.size > 600) {
        const oldest = seen.values().next().value;
        if (oldest) seen.delete(oldest);
      }
      queue.push(event);
      pump();
    };
    const loadRecent = async () => {
      const since = new Date(Date.now() - 90_000).toISOString();
      const [roulette, farm] = await Promise.all([
        (supabase as any).from("roulette_win_events")
          .select("id,round_id,user_id,user_name,avatar_url,outcome,payout,created_at")
          .gte("created_at", since).order("created_at", { ascending: true }).limit(100),
        (supabase as any).from("farm_wheel_win_events")
          .select("id,round_id,user_id,user_name,avatar_url,outcome,payout,created_at")
          .gte("created_at", since).order("created_at", { ascending: true }).limit(100),
      ]);
      if (!active) return;
      if (roulette.error) console.warn("[roulette-win-strip] catch-up failed:", roulette.error.message);
      else for (const row of roulette.data ?? []) enqueue("roulette77", row);
      if (farm.error) console.warn("[farm-wheel-win-strip] catch-up failed:", farm.error.message);
      else for (const row of farm.data ?? []) enqueue("farmWheel", row);
    };
    const channel = supabase.channel("room-global-game-win-strips:" + roomId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "roulette_win_events" }, (payload) => enqueue("roulette77", payload.new))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "farm_wheel_win_events" }, (payload) => enqueue("farmWheel", payload.new))
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void loadRecent();
      });
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
      pendingEvent = null;
      pendingKey = "";
      setGameWin(null);
      void supabase.removeChannel(channel);
    };
  }, [roomId]);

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
    let active = true;
    const ids = frameUsersKey.split("|");
    void Promise.all(ids.map(async (id) => {
      try { return [id, await fetchBadge(id)] as const; }
      catch (error) { console.warn("[room-badge] Could not load profile badge", error); return [id, null] as const; }
    })).then((entries) => {
      if (active) setSeatBadges(Object.fromEntries(entries));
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
    const refreshUserBadge = (id: string) => {
      if (!ids.has(id)) return;
      void fetchBadge(id).then((asset) => {
        if (active) setSeatBadges((current) => ({ ...current, [id]: asset }));
      }).catch((error) => console.warn("[room-badge] Could not refresh profile badge", error));
    };
    const refreshAllFrames = () => {
      for (const id of ids) {
        refreshUserFrame(id);
        refreshUserBadge(id);
      }
    };
    const channel = supabase.channel("room-equipped-frames:" + roomId)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_items" }, (payload) => {
        const row = (payload.new ?? payload.old) as { user_id?: string };
        if (row?.user_id) {
          refreshUserFrame(row.user_id);
          refreshUserBadge(row.user_id);
        }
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
    if (!roomSync.ready || !roomSync.room) return;
    const mode = ROOM_MODES.find((item) => item.id === roomSync.room?.mode_id) ?? ROOM_MODES[0];
    setModeId(mode.id);
  }, [roomSync.ready, roomSync.room?.mode_id]);

  useEffect(() => {
    if (!roomSync.ready) return;
    if (!roomSync.seats.some((seat) => seat.user_id === authUserId)) mic.stop();
  }, [roomSync.ready, roomSync.seats, authUserId, mic.stop]);

  useEffect(() => {
    if (!roomSync.ready) return;
    const mapped = roomSync.seats.map((row) => ({ no: row.seat_number + 1, occupied: !!row.user_id, locked: row.seat_status === "locked", hearts: 0 }));
    const mine = roomSync.seats.find((row) => row.user_id === authUserId);
    setRoom((current) => ({ ...current, seats: mapped, mySeat: mine ? mine.seat_number + 1 : null, micOn: !!mine?.mic_enabled }));
    setSeatOf(Object.fromEntries(roomSync.guests.map((guest) => [guest.uid, guest.seat || null])));
  }, [roomSync.ready, roomSync.seats, roomSync.guests, authUserId]);

  useEffect(() => {
    setAdmins(roomSync.admins);
  }, [roomSync.admins]);

  useEffect(() => {
    const meta = roomSync.room;
    if (!roomSync.ready || !meta) return;
    setInfo((current) => ({ ...current, name: meta.name || meta.title || current.name, topic: meta.description || current.topic, notice: meta.notice ?? current.notice, isPrivate: meta.room_type === "private" }));
    setCoverUrl(meta.cover_url || meta.cover || null);
    setMsgs((current) => current.map((message) => message.id === 1 ? { ...message, text: meta.notice || ANNOUNCEMENT } : message));
  }, [roomSync.ready, roomSync.room]);

  useEffect(() => {
    if (roomSync.syncError) toast.error(roomSync.syncError);
  }, [roomSync.syncError]);

  useEffect(() => {
    if (!roomSync.ready) return;
    setMsgs((current) => {
      const system = current.filter((message) => message.id <= 2);
      return [...system, ...roomSync.messages.map((message) => ({ id: Date.parse(message.createdAt), kind: "chat" as const, text: message.text, senderId: message.senderId, senderName: message.senderName }))];
    });
  }, [roomSync.ready, roomSync.messages]);

  const close = useCallback(() => { setPanel(null); setInboxPeerId(undefined); }, []);
  const refreshGameWallet = useCallback(async () => {
    const { data, error } = await supabase.from("profiles").select("coins").eq("id", authUserId).maybeSingle();
    if (!error && data) setRoom((current) => ({ ...current, coins: Number(data.coins ?? 0) }));
  }, [authUserId]);
  const openGameWallet = useCallback(() => {
    close();
    void navigate({ to: "/wallet", search: {} });
  }, [close, navigate]);
  const closeInvite = useCallback(() => setInviteSeat(null), []);
  const endPk = useCallback((finished: boolean) => {
    setPk(null);
    toast(finished ? "انتهى وقت PK" : "تم إنهاء PK");
  }, []);

  useEffect(() => {
    const configuredCount = Number(roomSync.room?.seat_count);
    if (Number.isInteger(configuredCount) && configuredCount > 0) {
      setRoom((current) => setSeatCount(current, Math.max(1, Math.min(20, configuredCount))));
    }
    const configuredMode = ROOM_MODES.find((mode) => mode.id === roomSync.room?.mode_id);
    if (configuredMode) setModeId(configuredMode.id);
  }, [roomSync.room?.seat_count, roomSync.room?.mode_id]);

  useEffect(() => {
    const shouldStopLocalMic =
      banned.includes(authUserId) ||
      micMuted.includes(authUserId) ||
      (roomSync.ready && !roomSync.guests.some((guest) => guest.uid === authUserId));
    if (!shouldStopLocalMic) return;
    mic.stop();
    setRoom((current) => setMic(current, false));
    void roomSync.setMicEnabled(false).catch(() => undefined);
  }, [authUserId, banned, micMuted, roomSync.ready, roomSync.guests, mic.stop, roomSync.setMicEnabled]);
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
    a.play().catch(() => setPlaying(null));
  }, [currentTrack]);
  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);
  useEffect(() => {
    if (!cast) return;
    const t = window.setTimeout(() => setCast(null), 5000);
    return () => window.clearTimeout(t);
  }, [cast]);
  useEffect(() => {
    if (!banner) return;
    const t = window.setTimeout(() => setBanner(null), 3500);
    return () => window.clearTimeout(t);
  }, [banner]);
  useEffect(() => {
    if (!combo) return;
    const t = window.setTimeout(() => setCombo(null), COMBO_SECONDS * 1000);
    return () => window.clearTimeout(t);
  }, [combo]);

  const toggleMic = async () => {
    if (banned.includes(authUserId) || micMuted.includes(authUserId)) {
      mic.stop();
      setRoom((current) => setMic(current, false));
      toast.error("الميك مكتوم أو تم منعك من التحدث بواسطة إدارة الغرفة");
      return;
    }
    if (room.micOn) {
      mic.stop();
      void roomSync.setMicEnabled(false).catch((error) => toast.error(error.message));
      setRoom((r) => setMic(r, false));
      return;
    }
    if (room.mySeat === null) {
      const free = room.seats.find((s) => !s.locked && !s.occupied);
      if (!free) {
        toast("لا يوجد مقعد متاح");
        return;
      }
      try { await roomSync.take(free.no - 1); } catch (error) { toast.error(error instanceof Error ? error.message : "تعذر حجز المقعد"); return; }
    }
    try {
      await mic.start();
      try { await roomSync.setMicEnabled(true); setRoom((r) => setMic(r, true)); } catch (error) { mic.stop(); toast.error(error instanceof Error ? error.message : "تعذر تشغيل الميكروفون"); }
    } catch {
      toast.error("لم يتم السماح باستخدام الميكروفون. فعّل الإذن من إعدادات المتصفح.");
    }
  };

  const leaveMic = () => {
    mic.stop();
    void roomSync.leaveSeat().catch((error) => toast.error(error.message));
    setRoom(leaveSeat);
    setCardSeat(null);
    close();
  };

  /** The other account sitting on a seat right now, if any. */
  const guestAt = (no: number) =>
    no !== room.mySeat && room.seats.some((s) => s.no === no && s.occupied)
      ? roomSync.guests.find((g) => seatOf[g.uid] === no && !banned.includes(g.uid) && !kicked.includes(g.uid))
      : undefined;
  /** People in the room who are not on a seat and can be invited onto the mic. */
  const offMic = roomSync.guests.filter((g) => g.uid !== authUserId && !banned.includes(g.uid) && !kicked.includes(g.uid) && !seatOf[g.uid]);
  const everyone: Member[] = [
    { id: authUserId, name: ME.name, img: IMG.avatar, owner: authUserId === roomOwnerId },
    ...roomSync.guests.filter((g) => g.uid !== authUserId).map((g) => ({ id: g.uid, name: g.name, img: g.img, owner: false })),
  ];
  const members = everyone.filter((m) => !banned.includes(m.id));
  const banFromRoom = async (id: string) => {
    const { error } = await (supabase as any).rpc("moderate_room_ban", { p_room_id: roomId, p_user_id: id, p_banned: true });
    if (error) return toast.error(error.message);
    await roomSync.refresh();
    toast("تم حظر العضو من الغرفة");
  };
  const unban = async (id: string) => {
    const { error } = await (supabase as any).rpc("moderate_room_ban", { p_room_id: roomId, p_user_id: id, p_banned: false });
    if (error) return toast.error(error.message);
    setKicked((k) => k.filter((x) => x !== id));
    await roomSync.refresh();
    toast("تم إلغاء الحظر");
  };

  const saveRoomInfo = async (next: RoomInfoState) => {
    if (!canManageRoomSettings) return toast.error("تعديل إعدادات الغرفة من صلاحية صاحب الغرفة أو مدير التطبيق فقط");
    const { data, error } = await supabase.from("rooms").update({ name: next.name, title: next.name, description: next.topic, notice: next.notice, updated_at: new Date().toISOString() }).eq("id", roomId).select("id").maybeSingle();
    if (error || !data) return toast.error(error?.message ?? "لم يتم حفظ بيانات الغرفة");
    setInfo(next);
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
  const firstRecipient = recipients[0];
  const openGifts = (targets?: number[]) => {
    setGiftTo(targets ?? null);
    setPanel("gifts");
  };

  const onSeat = (seat: Seat) => {
    setSelectedCardUser(null);
    if (seat.no === room.mySeat || guestAt(seat.no)) setCardSeat(seat.no);
    else setSeatMenu(seat.no);
  };

  /** Pays for the gift; returns false (with a notice) when it cannot be sent. */
  const payGift = async (gift: Gift, qty: number, targets: number[]): Promise<boolean> => {
    const still = targets.filter((no) => recipients.some((r) => r.no === no));
    if (still.length === 0) {
      toast("لا يوجد أحد على الميك لاستقبال الهدية");
      return false;
    }
    if (gift.catalogId) {
      const receiverIds = still.map((no) => no === room.mySeat ? authUserId : roomSync.guests.find((guest) => guest.seat === no)?.uid).filter((id): id is string => !!id);
      if (receiverIds.length !== still.length) {
        toast.error("تعذر تحديد حساب أحد المستلمين داخل الغرفة");
        return false;
      }
      const { error } = await (supabase as any).rpc("send_catalog_gift_batch", {
        p_catalog_id: gift.catalogId,
        p_receiver_ids: receiverIds,
        p_room_id: roomId,
        p_quantity: qty,
      });
      if (error) {
        toast.error(error.message);
        return false;
      }
      void supabase.from("profiles").select("coins").eq("id", authUserId).maybeSingle().then(({ data, error: profileError }) => {
        if (!profileError && data) setRoom((current) => ({ ...current, coins: Number(data.coins ?? 0) }));
      });
      void roomSync.refresh().catch((refreshError) => console.warn("[gift-sync] Background refresh failed", refreshError));
      return true;
    }
    const res = sendGiftToMany(room, still, gift.price, qty);
    if (!res.ok) {
      toast.error("رصيدك غير كافٍ");
      return false;
    }
    setRoom(res.room);
    return true;
  };
  const giftText = (gift: Gift, n: number, targets: number[]) => {
    const names = recipients.filter((r) => targets.includes(r.no)).map((r) => r.name);
    return `${ME.name} أرسل ${gift.name} ×${n} إلى ${names.length === recipients.length && names.length > 1 ? "الجميع" : names.join("، ")}`;
  };

  /** Announces the gift in every room the moment the amount sent becomes a luxury one. */
  const announce = (gift: Gift, qty: number, targets: number[], before: number) => {
    const n = targets.length;
    if (!isLuxuryGift(gift.price, qty, n, LUXURY_GIFT_MIN)) return;
    if (giftTier(gift.price * qty * n, LUXURY_TIERS) <= giftTier(gift.price * before * n, LUXURY_TIERS)) return;
    const names = recipients.filter((r) => targets.includes(r.no)).map((r) => r.name);
    const to = names.length === recipients.length && names.length > 1 ? "الجميع" : names.join("، ");
    setCast({ id: Date.now(), from: ME.name, img: IMG.avatar, to, gift, qty, room: info.name, total: gift.price * qty * n });
  };

  /** Queue gift animations: one full gift finishes before the next gift starts. */
  const startNextGiftFlight = () => {
    const next = giftQueue.current.shift();
    if (!next) { giftFlightActive.current = false; return; }
    giftFlightActive.current = true;
    flightId.current += 1;
    const id = flightId.current;
    setFlights([{ id, ...next }]);
    const durationMs = Math.max(1000, Math.min(125000, Number(next.gift.durationMs) || 4200));
    const sprayTailMs = next.qty > 1 ? 1050 : 120;
    window.setTimeout(() => {
      setFlights([]);
      startNextGiftFlight();
    }, durationMs + sprayTailMs);
  };
  const showGift = (gift: Gift, targets: number[], fast: boolean, qty = 1) => {
    if (fx.gift) return;
    const chunkSize = qty > 100 ? 100 : qty > 50 ? 50 : Math.max(1, qty);
    let remaining = Math.max(1, qty);
    while (remaining > 0) {
      const chunk = Math.min(chunkSize, remaining);
      giftQueue.current.push({ gift, targets, fast, qty: chunk });
      remaining -= chunk;
    }
    if (!giftFlightActive.current) startNextGiftFlight();
  };

  const showGiftBar = (gift: Gift, senderName: string, receiverNames: string[], qty: number) => {
    const section: GiftBarSection = gift.section === "lucky" ? "lucky" : gift.section === "normal" ? "static" : "animated";
    const config = giftDisplayConfigRef.current[section];
    if (!config?.url) return;
    const count = Math.max(1, Number(qty) || 1) * Math.max(1, receiverNames.length);
    setRoomGiftBar((current) => ({
      id: current?.section === section ? current.id : Date.now(),
      section,
      giftName: gift.name,
      giftUrl: gift.imageUrl,
      giftMime: gift.mediaType ?? "",
      senderName: senderName || "مستخدم",
      receiverNames: receiverNames.filter(Boolean),
      count: current?.section === section ? current.count + count : count,
    }));
    if (giftBarTimer.current !== null) window.clearTimeout(giftBarTimer.current);
    giftBarTimer.current = window.setTimeout(() => {
      setRoomGiftBar(null);
      giftBarTimer.current = null;
    }, config.durationMs);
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
      tracker.ids.add(event.id);
      if (event.senderId === authUserId) continue;
      const receiver = roomSync.guests.find((guest) => guest.uid === event.receiverId);
      if (!receiver?.seat) continue;
      const gift = catalogGifts.find((item) => item.catalogId === event.catalogId);
      addMsg("gift", event.senderName + " أرسل " + event.giftName + " ×" + event.quantity + " إلى " + event.receiverName);
      if (!gift) continue;
      showGift(gift, [receiver.seat], false, event.quantity);
      showGiftBar(gift, event.senderName, [event.receiverName], event.quantity);
      setBanner({ gift, targets: [receiver.seat], total: event.quantity });
    }
  }, [roomSync.ready, roomSync.giftEvents, roomSync.guests, catalogGifts, authUserId]);

  const onSendGift = async (gift: Gift, qty: number, targets: number[]) => {
    if (!(await payGift(gift, qty, targets))) return;
    const msgId = addMsg("gift", giftText(gift, qty, targets));
    showGift(gift, targets, false, qty);
    showGiftBar(gift, roomSync.guests.find((guest) => guest.uid === authUserId)?.name || ME.name, recipients.filter((recipient) => targets.includes(recipient.no)).map((recipient) => recipient.name), qty);
    setBanner({ gift, targets, total: qty });
    announce(gift, qty, targets, 0);
    setCombo({ gift, qty, targets, count: 1, msgId });
    close();
  };

  const onSendGiftFromBag = async (gift: Gift, qty: number, targets: number[]) => {
    if (!gift.catalogId) return toast.error("تعذر تحديد الهدية داخل الحقيبة");
    const still = targets.filter((no) => recipients.some((recipient) => recipient.no === no));
    const receiverIds = still.map((no) => no === room.mySeat ? authUserId : roomSync.guests.find((guest) => guest.seat === no)?.uid).filter((id): id is string => !!id);
    if (!receiverIds.length || receiverIds.length !== still.length) return toast.error("تعذر تحديد حساب أحد المستلمين");
    const { error } = await (supabase as any).rpc("send_owned_catalog_gift_batch", {
      p_catalog_id: gift.catalogId,
      p_receiver_ids: receiverIds,
      p_room_id: roomId,
      p_quantity: qty,
    });
    if (error) return toast.error(error.message);
    setGiftBag((current) => current.map((item) => item.id === gift.id ? { ...item, quantity: item.quantity - qty * receiverIds.length } : item).filter((item) => item.quantity > 0));
    addMsg("gift", giftText(gift, qty, still) + " · من الحقيبة");
    showGift(gift, still, false, qty);
    showGiftBar(gift, roomSync.guests.find((guest) => guest.uid === authUserId)?.name || ME.name, recipients.filter((recipient) => still.includes(recipient.no)).map((recipient) => recipient.name), qty);
    setBanner({ gift, targets: still, total: qty });
    announce(gift, qty, still, 0);
    void roomSync.refresh().catch((refreshError) => console.warn("[gift-bag-sync] Refresh failed", refreshError));
    close();
  };

  const onComboSend = async () => {
    if (!combo) return;
    if (!(await payGift(combo.gift, combo.qty, combo.targets))) {
      setCombo(null);
      return;
    }
    const count = combo.count + 1;
    const text = giftText(combo.gift, combo.qty * count, combo.targets);
    setMsgs((m) => m.map((x) => (x.id === combo.msgId ? { ...x, text } : x)));
    showGift(combo.gift, combo.targets, true, combo.qty);
    showGiftBar(combo.gift, roomSync.guests.find((guest) => guest.uid === authUserId)?.name || ME.name, recipients.filter((recipient) => combo.targets.includes(recipient.no)).map((recipient) => recipient.name), combo.qty);
    setBanner({ gift: combo.gift, targets: combo.targets, total: combo.qty * count });
    announce(combo.gift, combo.qty * count, combo.targets, combo.qty * combo.count);
    setCombo({ ...combo, count });
  };

  const onEmoji = (e: string) => {
    if (room.mySeat !== null) { setSeatEmoji(null); window.setTimeout(() => setSeatEmoji(e), 0); }
    else addMsg("chat", e);
  };

  const emojiAssetFor = (value: string | null | undefined) => {
    if (!value?.startsWith("asset:")) return null;
    return emojiAssets.find((asset) => asset.id === value.slice(6)) ?? null;
  };

  const sendChat = () => {
    const text = draft.trim().slice(0, 200);
    if (!text) return;
    void roomSync.sendMessage(text).then(() => { setDraft(""); close(); }).catch((error) => toast.error(error.message));
  };

  const soon = () => toast("هذه الميزة غير متاحة بعد");
  const pickBg = async (bg: Background) => {
    if (!canManageRoomSettings) return toast.error("تغيير خلفية الغرفة من صلاحية صاحب الغرفة أو مدير التطبيق فقط");
    if (!ownedBgs.includes(bg.id)) {
      const res = buy(room, bg.price);
      if (!res.ok) {
        toast.error("رصيدك غير كافٍ");
        return;
      }
      setRoom(res.room);
      setOwnedBgs((o) => [...o, bg.id]);
    }
    const { error } = await supabase.from("rooms").update({ background_url: bg.img, updated_at: new Date().toISOString() }).eq("id", roomId);
    if (error) return toast.error(error.message);
    setBgId(bg.id);
    await roomSync.refresh();
    toast.success("تم حفظ خلفية الغرفة ومزامنتها");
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
    const { error } = await supabase.from("rooms")
      .update({ background_url: data.publicUrl, updated_at: new Date().toISOString() })
      .eq("id", roomId);
    if (error) {
      await storage.remove([path]);
      return toast.error(error.message);
    }
    setCustomBg(data.publicUrl);
    setBgId("custom");
    await roomSync.refresh();
    toast.success("تم حفظ خلفية الغرفة ومزامنتها للجميع");
  };
  const addTracks = (files: File[]) => {
    const added = files
      .filter((f) => f.type.startsWith("audio/"))
      .map((f) => ({ id: (trackId.current += 1), name: f.name.replace(/\.[^.]+$/, ""), url: URL.createObjectURL(f) }));
    if (added.length === 0) {
      toast.error("اختر ملفًا صوتيًا");
      return;
    }
    setTracks((t) => [...t, ...added]);
  };
  const bgSrc = roomSync.room?.background_url || (bgId === "custom" && customBg ? customBg : (BACKGROUNDS.find((b) => b.id === bgId)?.img ?? IMG.bg));

  const lockRoom = async (pass: string) => {
    const { error } = await supabase.rpc("set_room_password", { p_room_id: roomId, p_password: pass });
    if (error) return toast.error(error.message);
    setInfo((i) => ({ ...i, isPrivate: true }));
    setAskPassword(false);
    await roomSync.refresh();
    toast.success("تم قفل الغرفة وحفظ كلمة المرور للجميع");
  };
  const setPrivate = async (on: boolean) => {
    if (!canManageRoomSettings) return toast.error("قفل الغرفة من صلاحية صاحب الغرفة أو مدير التطبيق فقط");
    if (on) {
      setAskPassword(true);
      return;
    }
    const { error } = await supabase.rpc("set_room_password", { p_room_id: roomId, p_password: null });
    if (error) return toast.error(error.message);
    setInfo((i) => ({ ...i, isPrivate: false }));
    await roomSync.refresh();
    toast.success("تم فتح الغرفة للجميع");
  };
  const pickCover = async (file: File) => {
    if (!canManageRoomSettings) return toast.error("تغيير صورة الغرفة من صلاحية صاحب الغرفة أو مدير التطبيق فقط");
    if (!file.type.startsWith("image/")) return toast.error("اختر ملف صورة");
    const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "img";
    const path = `room-covers/${roomId}/${authUserId}/${crypto.randomUUID()}.${extension}`;
    const storage = supabase.storage.from("sada-app-assets");
    const uploaded = await storage.upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
    if (uploaded.error) return toast.error(uploaded.error.message);
    const { data } = storage.getPublicUrl(path);
    const { error } = await supabase.from("rooms").update({ cover: data.publicUrl, cover_url: data.publicUrl, updated_at: new Date().toISOString() }).eq("id", roomId).eq("owner_id", authUserId);
    if (error) {
      await storage.remove([path]);
      return toast.error(error.message);
    }
    setCoverUrl(data.publicUrl);
    await roomSync.refresh();
    toast.success("تم حفظ صورة الغرفة ومزامنتها للجميع");
  };

  const isRoomOwner = authUserId === roomOwnerId;
  const isRoomAdmin = admins.includes(authUserId);
  useEffect(() => {
    let active = true;
    if (isRoomOwner) setCanManageRoomSettings(true);
    else if (authUserId) void fetchIsAdmin(authUserId).then((allowed) => { if (active) setCanManageRoomSettings(allowed); }).catch(() => { if (active) setCanManageRoomSettings(false); });
    else setCanManageRoomSettings(false);
    return () => { active = false; };
  }, [authUserId, isRoomOwner]);
  const canManageRoomSeats = isRoomOwner || isRoomAdmin;
  const onTool = (a: ToolAction) => {
    if (["mode", "pk"].includes(a) && !canManageRoomSettings) {
      toast.error("نمط الغرفة وPK من صلاحية صاحب الغرفة والمشرف فقط");
      return;
    }
    if (["counter", "request", "video"].includes(a) && !isRoomOwner) {
      toast.error("هذه الأدوات من صلاحية صاحب الغرفة فقط");
      return;
    }
    if (["background", "frame", "public"].includes(a) && !canManageRoomSettings) {
      toast.error("إعدادات الغرفة من صلاحية صاحب الغرفة فقط");
      return;
    }
    if (["chat", "log", "settings"].includes(a) && !canManageRoomSettings) {
      toast.error("إدارة الدردشة وسجل القيود من صلاحية صاحب الغرفة والمشرف فقط");
      return;
    }
    switch (a) {
      case "background":
        setPanel("backgrounds");
        break;
      case "frame":
        setPanel("coverFrames");
        break;
      case "music":
        setPanel("music");
        break;
      case "public":
        if (!info.isPrivate) close();
        setPrivate(!info.isPrivate);
        break;
      case "request":
        setPanel("request");
        break;
      case "counter":
        setPanel("counter");
        break;
      case "chat":
        setPanel("chatSettings");
        break;
      case "log":
        setPanel("log");
        break;
      case "video":
        setPanel("video");
        break;
      case "frameSettings":
        setPanel("frames");
        break;
      case "number":
        addMsg("lucky", String(1 + Math.floor(Math.random() * 99)));
        close();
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
      case "pk":
        setPanel("pk");
        break;
      default:
        soon();
    }
  };

  const cardGuest = cardSeat === null || cardSeat === room.mySeat ? undefined : guestAt(cardSeat);
  const cardUser: CardUser | null = selectedCardUser ?? (
    cardSeat === null
      ? null
      : cardSeat === room.mySeat
        ? { no: cardSeat, name: ME.name, img: IMG.avatar, uid: authUserId, publicId: user.uid, vip: ME.vip, level: user.level, wealth: ME.wealth, city: ME.city, gifts: ME.gifts, fans: ME.fans, family: user.family ?? null }
        : cardGuest
          ? { no: cardSeat, ...cardGuest }
          : null
  );
  const seatForMenu = room.seats.find((s) => s.no === seatMenu);
  const hearts = totalHearts(room);
  const level = roomLevel(hearts, LEVELS.map((l) => l.need));
  const seatCount = room.seats.length;
  const gridColumns = seatCount <= 4 ? 2 : seatCount <= 8 ? 4 : 5;
  const compact = seatCount > 8;
  const voiceAllowedIds = new Set(
    roomSync.seats
      .filter((seat) => !!seat.user_id && seat.seat_status === "occupied" && seat.mic_enabled)
      .map((seat) => seat.user_id as string),
  );
  const visible = msgs.filter((message) => {
    if (tab === "all") return true;
    if (tab === "chat") return message.kind === "chat" || message.kind === "lucky";
    if (tab === "gift") return message.kind === "gift";
    return message.kind === "system" || message.kind === "share" || message.kind === "join";
  });

  if (roomSync.passwordRequired) {
    return (
      <main className="relative mx-auto flex h-dvh w-full max-w-[430px] items-center justify-center bg-background px-6 text-foreground">
        <RoomEntryPasswordDialog error={roomSync.passwordError} onSubmit={setEntryPassword} onCancel={onExitRoom} />
      </main>
    );
  }
  if (roomSync.syncError && !roomSync.ready) {
    return (
      <main className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col items-center justify-center gap-3 bg-background px-6 text-center text-foreground">
        <Lock className="size-10 text-destructive" aria-hidden />
        <h1 className="text-xl font-bold">تعذر دخول الغرفة</h1>
        <p className="text-sm text-muted-foreground">{roomSync.syncError}</p>
        <button type="button" onClick={onExitRoom} className="gold-button mt-2 rounded-full px-8 py-2.5 font-bold">رجوع</button>
      </main>
    );
  }

  return (
    <main className="voice-room relative mx-auto flex h-dvh min-h-[100dvh] w-full min-w-0 max-w-[430px] flex-col overflow-hidden bg-background">
      {gameWin && <GameWinTicker event={gameWin} config={gameWinConfig[gameWin.game === "roulette77" ? "roulette" : "farmWheel"]} gameImageUrl={gameWin.game === "farmWheel" ? gameWinConfig.farmWheelImageUrl : "https://hush-and-holler-hall.lovable.app/__l5e/assets-v1/c902d63e-4c92-4647-8f30-208eff5bf187/games.jpg"} />}
      {roomGiftBar && (() => {
        const config = giftDisplayConfig[roomGiftBar.section];
        const horizontal = config.horizontal === "left" ? { left: 8 } : config.horizontal === "right" ? { right: 8 } : { left: "50%" };
        const vertical = config.vertical === "bottom"
          ? { bottom: `calc(env(safe-area-inset-bottom) + ${config.offset}px)` }
          : config.vertical === "center" ? { top: "50%" } : { top: `calc(env(safe-area-inset-top) + ${config.offset}px)` };
        const transform = config.horizontal === "center"
          ? (config.vertical === "center" ? "translate(-50%, -50%)" : "translateX(-50%)")
          : (config.vertical === "center" ? "translateY(-50%)" : undefined);
        return <div className="pointer-events-none fixed z-[85]" style={{ ...horizontal, ...vertical, width: `min(94vw, ${config.width}px)`, height: config.height, transform }}>
          <div className="relative isolate flex h-full w-full items-center justify-between gap-2 overflow-hidden rounded-2xl px-3 text-white" style={{ background: config.url ? "transparent" : "linear-gradient(110deg,rgba(12,19,42,.96),rgba(65,38,94,.94),rgba(13,21,43,.96))" }}>
            {config.url && <div className="absolute inset-0 z-0 overflow-hidden rounded-2xl">
              {config.mime.toLowerCase().includes("svga") ? <SvgaAssetPlayer src={config.url} className="absolute inset-0 h-full w-full" loops={0} muteAudio /> :
                config.mime.toLowerCase().startsWith("video/") ? <video src={config.url} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-fill" /> :
                <img src={config.url} alt="" className="absolute inset-0 h-full w-full object-fill" />}
            </div>}
            <div className="relative z-[1] min-w-0 flex-1 text-center leading-tight">
              <p className="truncate text-[10px] font-bold">{roomGiftBar.senderName} أرسل {roomGiftBar.giftName}</p>
              <p className="truncate text-[9px] font-bold text-amber-100">إلى {roomGiftBar.receiverNames.join("، ") || "أعضاء الغرفة"} · ×{roomGiftBar.count}</p>
            </div>
            {roomGiftBar.giftUrl && <span className="relative z-[1] grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-black/15">
              {roomGiftBar.giftMime.toLowerCase().includes("svga") ? <SvgaAssetPlayer src={roomGiftBar.giftUrl} className="size-full" loops={0} muteAudio /> :
                roomGiftBar.giftMime.toLowerCase().startsWith("video/") ? <video src={roomGiftBar.giftUrl} autoPlay muted loop playsInline className="size-full object-contain" /> :
                <img src={roomGiftBar.giftUrl} alt="" className="size-full object-contain" />}
            </span>}
          </div>
        </div>;
      })()}
      {entryEffect ? (
        <div className="pointer-events-none absolute inset-0 z-[90] flex items-center justify-center overflow-hidden">
          <div className="relative flex h-full w-full items-center justify-center">
            {entryEffect.asset.mimeType.toLowerCase().includes("svga") ? (
              <SvgaAssetPlayer src={entryEffect.asset.url} className="h-full w-full max-h-full max-w-full object-contain" loops={1} holdLastFrame />
            ) : entryEffect.asset.mimeType.startsWith("video/") ? (
              <video src={entryEffect.asset.url} autoPlay playsInline loop={false} className="block h-full w-full max-h-full max-w-full object-contain" />
            ) : entryEffect.asset.mimeType.startsWith("audio/") ? (
              <div className="grid place-items-center gap-2 text-white">
                <span className="text-4xl">♫</span>
                <audio src={entryEffect.asset.url} autoPlay onEnded={() => setEntryEffect(null)} />
              </div>
            ) : (
              <img src={entryEffect.asset.url} alt="" className="block h-full w-full max-h-full max-w-full object-contain" />
            )}
          </div>
          <span className="absolute bottom-[calc(env(safe-area-inset-bottom)+76px)] rounded-full border border-white/15 bg-black/85 px-4 py-1 text-sm font-bold text-white shadow-lg">{entryEffect.guest.name}</span>
        </div>
      ) : null}
      {Object.entries(mic.remoteStreams).filter(([id]) => voiceAllowedIds.has(id) && !banned.includes(id)).map(([id, stream]) => <audio key={id} autoPlay playsInline className="hidden" ref={(node) => { if (node && node.srcObject !== stream) node.srcObject = stream; }} />)}
      <h1 className="sr-only">غرفة الدردشة الصوتية: {info.name}</h1>
      <img
        src={bgSrc}
        alt=""
        fetchPriority="high"
        className="absolute inset-0 size-full object-cover"
      />
      <audio ref={audioRef} loop className="hidden" />

      {cast && <WinBanner own={cast} />}

      {/* Header */}
      <header className="relative z-10 flex items-center gap-[11px] px-3 pt-6">
        <div className="flex w-[54%] min-w-0 shrink-0 items-center gap-1.5 rounded-xl bg-foreground/10 p-1">
          <button
            type="button"
            aria-label="معلومات الغرفة"
            onClick={() => setPanel("info")}
            className="cover-3d flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg text-base"
          >
            {coverUrl ? <img src={coverUrl} alt="" decoding="async" fetchPriority="high" className="size-full object-cover object-center" /> : "م"}
          </button>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 text-[11px] leading-tight">
              {info.isPrivate && <Lock className="size-2.5 shrink-0 text-gold" aria-label="غرفة خاصة" />}
              <span className="truncate">{info.name}</span>
            </p>
            <button type="button" onClick={() => setPanel("level")} aria-label="مستوى الغرفة" className="block text-[10px] leading-tight text-foreground/85" dir="ltr">
              ID:{ME.uid} LV.{level}
            </button>
          </div>
          <button
            type="button"
            aria-label={followed ? "إلغاء المتابعة" : "متابعة الغرفة"}
            aria-pressed={followed}
            disabled={followBusy}
            onClick={() => void toggleFollowRoom()}
            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground/15 disabled:opacity-50"
          >
            <Heart className={cn("size-4 text-heart", followed && "fill-heart")} />
          </button>
        </div>
        <span className="flex-1" />
        <button type="button" aria-label="إبلاغ المعجبين" onClick={() => toast("تم إبلاغ المعجبين")}><Flag className="size-5" strokeWidth={2.5} /></button>
        <button type="button" aria-label="سجل الغرفة" onClick={() => toast("لا يوجد سجل بعد")} ><History className="size-5" strokeWidth={2.5} /></button>
        <button type="button" aria-label="الخروج" onClick={() => setPanel("parties")} ><Power className="size-5" strokeWidth={2.5} /></button>
      </header>

      <div className="relative z-10 mt-2.5 flex items-center justify-between px-3">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="شعبية الغرفة" onClick={() => setPanel("level")} className="flex h-5 items-center gap-1 rounded-full bg-foreground/10 px-2 text-[10px]">
            <Flame className="size-3.5 fill-gold text-destructive" /> <span dir="ltr">{hearts}</span>
          </button>
          <button type="button" onClick={() => setPanel("ranking")} className="flex h-5 items-center gap-1 rounded-full bg-foreground/10 px-2 text-[10px]">
            <Trophy className="size-3.5 fill-gold text-gold" aria-hidden /> القائمة اليومية
          </button>
          {pk && <PkTimer endsAt={pk.endsAt} size={pk.size} onEnd={endPk} />}
        </div>
        <span className="flex h-5 items-center gap-1 rounded-full bg-foreground/10 ps-0.5 pe-2 text-[10px]">
          <img src={IMG.avatar} alt="" className="size-4 rounded-full object-cover" />
          <Users className="size-3" aria-hidden /> {members.filter((m) => !kicked.includes(m.id)).length}
        </span>
      </div>

      {/* Seats */}
      <section aria-label="المقاعد" style={{ gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` }} className={cn("no-scrollbar relative z-10 mt-1 grid max-h-[46%] shrink-0 overflow-y-auto overflow-x-hidden pb-1 pt-2.5", compact || seatCount > 10 ? "gap-y-2" : "gap-y-[19px]")}>
        {room.seats.map((s) => (
          <SeatView
            key={s.no}
            seat={s}
            compact={compact}
            guest={s.no === room.mySeat ? undefined : guestAt(s.no)}
            mine={s.no === room.mySeat}
            guestAdmin={admins.includes(guestAt(s.no)?.uid ?? "")}
            guestMuted={micMuted.includes(guestAt(s.no)?.uid ?? "")}
            micOn={room.micOn}
            speaking={mic.speaking}
            staticFrame={staticFrames}
            frame={s.no === room.mySeat ? seatFrames[authUserId] : seatFrames[guestAt(s.no)?.uid ?? ""]}
            emoji={seatEmoji}
            emojiAsset={emojiAssetFor(seatEmoji)}
            showHearts={showHearts}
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
        <div ref={listRef} className="no-scrollbar me-[26%] min-w-0 flex-1 space-y-2 overflow-y-auto pb-2">
          {visible.length === 0 && <p className="rounded-md bg-foreground/10 px-2.5 py-1.5 text-[11.5px] text-foreground/70">لا توجد رسائل هنا بعد</p>}
          {visible.map((m) =>
            m.kind === "chat" || m.kind === "lucky" ? (
              <div key={m.id} className="flex items-start gap-1.5">
                <button type="button" aria-label={`فتح ملف ${m.senderName ?? ME.name}`} onClick={() => {
                  const senderId = m.senderId;
                  if (!senderId) return;
                  if (senderId === authUserId) {
                    setCardSeat(null);
                    setSelectedCardUser({ no: 0, name: user.name, img: user.avatarUrl || IMG.avatar, uid: authUserId, publicId: user.uid, vip: user.vip, wealth: user.wealth, city: user.city, gifts: user.gifts, fans: user.fans, family: user.family ?? null });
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
                  <p className={cn("truncate text-[11px] leading-4 text-white", (m.senderId === authUserId ? user.vip : roomSync.guests.find((guest) => guest.uid === m.senderId)?.vip ?? 0) > 0 && "vip-name")} style={(() => { const level = m.senderId === authUserId ? user.vip : roomSync.guests.find((guest) => guest.uid === m.senderId)?.vip ?? 0; const hue = (level * 37) % 360; return level > 0 ? { backgroundImage: `linear-gradient(90deg,hsl(${hue} 95% 82%),hsl(${(hue + 58) % 360} 95% 72%),hsl(${(hue + 118) % 360} 95% 84%))` } : undefined; })()}>{m.senderName ?? ME.name}</p>
                  <TagBadge tag={tag} />
                  <div className="mt-1 w-fit max-w-full rounded-md bg-foreground/12 px-2.5 py-1.5 text-[11.5px] leading-4">
                    {m.kind === "lucky" ? (
                      <p className="flex items-center gap-2">
                        رقم الحظ <span className="lucky-number text-2xl font-black leading-none" dir="ltr">{m.text}</span>
                      </p>
                    ) : m.text.startsWith("asset:") && emojiAssetFor(m.text) ? (
                      <img src={emojiAssetFor(m.text)!.url} alt="إيموجي" className="size-10 object-contain" />
                    ) : (
                      <p className="break-words">{m.text}</p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div
                key={m.id}
                className={cn(
                  "w-fit max-w-full rounded-md bg-foreground/12 px-2.5 py-1.5 text-[11.5px] leading-4",
                  (m.kind === "system" || m.kind === "join") && "text-mint",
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
          <button type="button" aria-label="فعالية مغامرة عيد الميلاد" onClick={() => openGifts()} className="block">
            <img src={IMG.event} alt="" className="h-12 w-[77px] rounded-md object-cover" />
            <span className="mt-1.5 flex justify-center gap-1.5" aria-hidden>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <span key={i} className={cn("size-1 rounded-full", i === 0 ? "bg-primary" : "bg-foreground/40")} />
              ))}
            </span>
          </button>
        </div>
      </div>

      {/* Bottom bar */}
      <nav aria-label="أدوات الغرفة" className="relative z-10 flex items-center gap-[15px] pb-5 ps-[18px] pe-[11px] pt-2">
        <button type="button" aria-label="اكتب رسالة" onClick={() => setPanel("input")}><MessageCircleMore className="size-[26px] drop-shadow-md" /></button>
        <button type="button" aria-label="الإيموجي" onClick={() => setPanel("emoji")}><Smile className="size-[26px] drop-shadow-md" /></button>
        <button
          type="button"
          aria-label={room.micOn ? "إغلاق الميكروفون" : "فتح الميكروفون"}
          aria-pressed={room.micOn}
          onClick={() => void toggleMic()}
          className="relative"
        >
          <Mic className="size-[26px] drop-shadow-md" />
          {!room.micOn && <span className="absolute inset-y-0 start-1/2 w-[3px] -translate-x-1/2 -rotate-45 rounded bg-destructive rtl:translate-x-1/2" aria-hidden />}
        </button>
        <button
          type="button"
          aria-label="الرسائل"
          onClick={() => {
            setUnread(0);
            setInboxPeerId(undefined);
            setPanel("inbox");
          }}
          className="relative"
        >
          <Mail className="size-[26px] drop-shadow-md" />
          {unread > 0 && (
            <span className="absolute -top-1.5 -start-1 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px]">{unread}</span>
          )}
        </button>
        <button type="button" aria-label="الأدوات" onClick={() => setPanel("tools")}><LayoutGrid className="size-[26px] drop-shadow-md" /></button>
        <span className="flex-1" />
        <button type="button" aria-label="الألعاب" onClick={() => setPanel("games")}><img src={IMG.gamepad} alt="" className="w-[35px]" /></button>
        <button type="button" aria-label="الهدايا" onClick={() => openGifts()}><img src={IMG.gift} alt="" className="w-8" /></button>
      </nav>

      {/* Gift effect */}
      {banner && !fx.gift && (
        <GiftBanner gift={banner.gift} total={banner.total} to={recipients.filter((r) => banner.targets.includes(r.no))} />
      )}
      {flights.map((f) => (
        <GiftFlight key={f.id} gift={f.gift} targets={f.targets} fast={f.fast} qty={f.qty} />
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
      {panel === "emoji" && <EmojiPanel onClose={close} onPick={onEmoji} assets={emojiAssets} />}
      {panel === "games" && <GamesPanel onClose={close} onPick={(game) => setPanel(game === "roulette77" ? "roulette" : "farmWheel")} />}
      {(panel === "roulette" || panel === "farmWheel") && <GameEmbedPanel game={panel === "roulette" ? "roulette77" : "farmWheel"} user={user} onClose={close} onWalletUpdated={refreshGameWallet} onOpenWallet={openGameWallet} />}
      {panel === "gifts" && (
        <GiftsPanel
          onClose={close}
          coins={room.coins}
          recipients={recipients}
          initial={giftTo ?? (firstRecipient ? [firstRecipient.no] : [])}
          onSend={onSendGift}
          onSendFromBag={onSendGiftFromBag}
          catalogGifts={catalogGifts}
          giftBag={giftBag}
          giftBoxBackground={giftBoxBackground}
        />
      )}
      {panel === "mode" && (
        <RoomModeSheet
          current={modeId}
          onClose={close}
          onConfirm={async (m) => {
            if (!canManageRoomSeats) { toast.error("تغيير نمط الغرفة من صلاحية صاحب الغرفة والمشرف فقط"); return; }
            const { error } = await (supabase as any).rpc("set_room_mode", { p_room_id: roomId, p_mode_id: m.id });
            if (error) { toast.error(error.message); return; }
            if (room.mySeat !== null && room.mySeat > m.seats) mic.stop();
            await roomSync.refresh();
            setModeId(m.id);
            toast.success(`تم تغيير نمط الغرفة إلى ${m.label} ومزامنته للجميع`);
            close();
          }}
        />
      )}
      {panel === "pk" && (
        <PkSheet
          onClose={close}
          onStart={(minutes, size) => {
            if (!canManageRoomSeats) { toast.error("PK من صلاحية صاحب الغرفة والمشرف فقط"); return; }
            setPk({ endsAt: Date.now() + minutes * 60000, size });
            addMsg("system", `بدأ PK ${size} لمدة ${minutes} دقيقة`);
            close();
          }}
        />
      )}
      {panel === "tools" && (
        <ToolsPanel onClose={close} onAction={onTool} isPrivate={info.isPrivate} isRoomOwner={isRoomOwner} canManageRoom={canManageRoomSettings} muted={muted} effects={!fx.entry && !fx.gift && !fx.lucky} showHearts={showHearts} requestMode={requestMode} />
      )}
      {panel === "level" && (
        <LevelPanel
          onClose={close}
          hearts={hearts}
          level={level}
          onGifts={() => openGifts()}
          onHelp={() => toast("أرسل الهدايا داخل الغرفة لرفع مستواها")}
        />
      )}
      {panel === "ranking" && (
        <Sheet label="القائمة اليومية" onClose={close} className="px-4 pb-8 pt-5">
          <h2 className="flex items-center justify-center gap-2 text-lg font-bold text-gold">
            <Trophy className="size-5 fill-gold" aria-hidden /> القائمة اليومية
          </h2>
          <ol className="mt-4 space-y-2">
            {ranking(room).map((s, i) => {
              const r = recipients.find((x) => x.no === s.no);
              if (!r) return null;
              return (
                <li key={s.no} className="flex items-center gap-3 rounded-xl bg-panel-soft px-3 py-2">
                  <span className={cn("w-5 text-center font-black", i === 0 ? "text-gold" : "text-foreground/60")} dir="ltr">{i + 1}</span>
                  <img src={r.img} alt="" className="size-9 rounded-full object-cover" />
                  <span className="min-w-0 flex-1 truncate text-sm" dir="auto">{r.name}</span>
                  <span className="flex items-center gap-1 text-sm" dir="ltr">
                    {s.hearts} <Heart className="size-4 fill-heart text-heart" aria-hidden />
                  </span>
                </li>
              );
            })}
          </ol>
        </Sheet>
      )}
      {cardUser && panel === null && (
        <UserCard
          user={cardUser}
          frame={seatFrames[cardUser.uid] ?? null}
          badge={seatBadges[cardUser.uid] ?? null}
          tag={tag}
          mine={cardUser.uid === authUserId}
          followed={following.includes(cardUser.uid)}
          onClose={() => { setCardSeat(null); setSelectedCardUser(null); }}
          onOpenProfile={() => { const profileId = cardUser.uid; setCardSeat(null); setSelectedCardUser(null); void navigate({ to: "/profile/$userId", params: { userId: profileId } }); }}
          onLeave={leaveMic}
          onGift={() => {
            setCardSeat(null);
            openGifts([cardUser.no]);
          }}
          onFollow={() => setFollowing((f) => (f.includes(cardUser.uid) ? f.filter((u) => u !== cardUser.uid) : [...f, cardUser.uid]))}
          onMention={() => {
            setCardSeat(null);
            setDraft(`@${cardUser.name} `);
            setPanel("input");
          }}
          onReport={() => {
            setCardSeat(null);
            toast("تم إرسال البلاغ");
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
                  toast.success(nextStatus === "muted" ? "تم كتم الميك" : "تم إلغاء كتم الميك");
                  await roomSync.refresh();
                });
              },
              onAdmin: () => {
                if (authUserId !== roomOwnerId) return toast.error("إضافة المشرفين من صلاحية صاحب الغرفة فقط");
                const enabled = !admins.includes(cardUser.uid);
                void (supabase as any).rpc("set_room_admin", { p_room_id: roomId, p_user_id: cardUser.uid, p_enabled: enabled }).then(async ({ error }: { error: { message: string } | null }) => {
                  if (error) return toast.error(error.message);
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
                  toast.success("تم إنزال " + cardUser.name + " من الميك");
                  await roomSync.refresh();
                });
              },
              onKick: () => {
                void (supabase as any).rpc("kick_room_member", { p_room_id: roomId, p_user_id: cardUser.uid }).then(async ({ error }: { error: { message: string } | null }) => {
                  if (error) return toast.error(error.message);
                  setCardSeat(null);
                  toast("تم طرد " + cardUser.name + " من الغرفة");
                  await roomSync.refresh();
                });
              },
              onBan: () => {
                banFromRoom(cardUser.uid);
                setCardSeat(null);
              },
            },
          })}
        />
      )}
      {panel === "inbox" && <InboxPanel onClose={close} userId={authUserId} initialUserId={inboxPeerId} />}
      {panel === "parties" && (
        <PartiesDrawer
          onClose={close}
          onExit={() => {
            mic.stop();
            setPlaying(null);
            setRoom((r) => setMic(r, false));
            close();
            onExitRoom();
          }}
          onPick={(n) => toast(`غرفة «${n}» غير متاحة بعد`)}
        />
      )}
      {panel === "effects" && <EffectsSheet onClose={close} flags={fx} onChange={setFx} />}
      {panel === "frames" && <FramesSheet onClose={close} checked={staticFrames} onChange={setStaticFrames} />}
      {panel === "log" && <RestrictionsSheet onClose={close} />}
      {panel === "chatSettings" && (
        <ChatSettingsSheet
          onClose={close}
          ownersOnly={ownersOnly}
          onToggle={() => {
            toast(ownersOnly ? "يمكن للجميع التحدث في الدردشة الآن" : "الدردشة الآن لصاحب الغرفة والمشرف فقط");
            setOwnersOnly((v) => !v);
            close();
          }}
          onClear={() => {
            setMsgs((m) => m.filter((x) => x.kind === "system"));
            toast("تم مسح سجل الشات العام");
            close();
          }}
        />
      )}
      {panel === "counter" && (
        <CounterSheet
          onClose={close}
          running={showHearts}
          onReset={() => {
            setRoom(resetHearts);
            toast("تمت إعادة تعيين العداد");
            close();
          }}
          onToggle={() => {
            setShowHearts((v) => !v);
            close();
          }}
        />
      )}
      {panel === "request" && (
        <ConfirmDialog
          label="طلب الميك"
          stacked
          onClose={close}
          onConfirm={() => {
            toast(requestMode ? "تم التحويل إلى الميك الحر" : "تم التحويل إلى طلب الميك");
            setRequestMode((v) => !v);
            close();
          }}
        >
          {requestMode
            ? "هل تريد تحويله إلى الميك الحر؟ (أخذ الميك لا يحتاج الى الطلب)"
            : "هل تريد تحويله إلى طلب الميك؟ (أخذ الميك يحتاج الى الطلب)"}
        </ConfirmDialog>
      )}
      {panel === "video" && (
        <VideoDialog
          onClose={close}
          onConfirm={(reset) => {
            if (reset) setRoom(resetHearts);
            close();
            toast("البث بالفيديو غير متاح بعد");
          }}
        />
      )}
      {panel === "info" && (
        <RoomInfo
          info={info}
          level={level}
          coverUrl={coverUrl}
          members={members}
          banned={roomSync.bannedMembers}
          admins={admins}
          canManageMembers={canManageRoomSeats}
          canEditRoom={canManageRoomSettings}
          tag={tag}
          onChange={saveRoomInfo}
          onClose={close}
          onBackground={() => setPanel("backgrounds")}
          onCover={pickCover}
          onPrivate={setPrivate}
          onBan={banFromRoom}
          onUnban={unban}
          onTag={(t) => {
            setTag(t);
            toast("تم حفظ علامة العضو");
          }}
        />
      )}
      {askPassword && <PasswordDialog onClose={() => setAskPassword(false)} onConfirm={lockRoom} />}
      {panel === "backgrounds" && (
        <BackgroundPage
          coins={room.coins}
          current={bgId}
          owned={ownedBgs}
          customUrl={customBg}
          onPick={pickBg}
          onCustom={customBgPick}
          onClose={close}
        />
      )}
      {panel === "coverFrames" && (
        <FramesPage coins={room.coins} onClose={close} onPick={(n) => toast(`إطار ${n} يُفتح عبر النشاطات`)} />
      )}
      {panel === "music" && (
        <MusicSheet
          onClose={close}
          tracks={tracks}
          playing={playing}
          onAdd={addTracks}
          onToggle={(id) => setPlaying((p) => (p === id ? null : id))}
          onRemove={(id) => {
            setPlaying((p) => (p === id ? null : p));
            setTracks((t) => t.filter((x) => x.id !== id));
          }}
        />
      )}

      {inviteSeat !== null && (
        <InviteSheet
          seatNo={inviteSeat}
          people={offMic}
          onClose={closeInvite}
          onInvite={(g) => {
            void (supabase as any).rpc("set_room_seat", {
              p_room_id: roomId,
              p_seat_number: inviteSeat - 1,
              p_user_id: g.uid,
              p_seat_status: "occupied",
            }).then(async ({ error }: { error: { message: string } | null }) => {
              if (error) return toast.error(error.message);
              setInviteSeat(null);
              await roomSync.refresh();
              toast.success(`تمت دعوة ${g.name} على الميك`);
            });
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
            else void roomSync.take(seatForMenu.no - 1).then(() => setRoom((r) => takeSeat(r, seatForMenu.no))).catch((error) => toast.error(error.message));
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
