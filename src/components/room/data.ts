import avatarAsset from "@/assets/avatar.jpg.asset.json";
import bgAsset from "@/assets/bg.jpg.asset.json";
import bgChaebolAsset from "@/assets/bg-chaebol-tycoon.jpg.asset.json";
import bgCrimsonAsset from "@/assets/bg-crimson-moon.jpg.asset.json";
import bgKingAsset from "@/assets/bg-golden-king.jpg.asset.json";
import bgIceAsset from "@/assets/bg-ice-warrior.jpg.asset.json";
import bgQueenAsset from "@/assets/bg-purple-queen.jpg.asset.json";
import bgThunderAsset from "@/assets/bg-thunder-boss.jpg.asset.json";
import chestBlueAsset from "@/assets/chest-blue.png.asset.json";
import chestGreenAsset from "@/assets/chest-green.png.asset.json";
import chestRedAsset from "@/assets/chest-red.png.asset.json";
import chestWoodAsset from "@/assets/chest-wood.png.asset.json";
import eventAsset from "@/assets/event.jpg.asset.json";
import winBannerAsset from "@/assets/win-banner.webp.asset.json";
import framesAsset from "@/assets/frames.jpg.asset.json";
import guest1Asset from "@/assets/guest1.jpg.asset.json";
import guest2Asset from "@/assets/guest2.jpg.asset.json";
import guest3Asset from "@/assets/guest3.jpg.asset.json";
import funAsset from "@/assets/fun.jpg.asset.json";
import gamepadAsset from "@/assets/gamepad.png.asset.json";
import gamesAsset from "@/assets/games.jpg.asset.json";
import giftAsset from "@/assets/gift.png.asset.json";
import giftsAsset from "@/assets/gifts-clear.webp.asset.json";
import modeChatAsset from "@/assets/mode-chat.jpg.asset.json";
import layoutChatAsset from "@/assets/layout-chat.jpg.asset.json";
import modeCpAsset from "@/assets/mode-cp.jpg.asset.json";
import layoutCpAsset from "@/assets/layout-cp.jpg.asset.json";
import modeMusicAsset from "@/assets/mode-music.jpg.asset.json";
import layoutMusicAsset from "@/assets/layout-music.jpg.asset.json";
import modePartyAsset from "@/assets/mode-party.jpg.asset.json";
import layoutPartyAsset from "@/assets/layout-party.jpg.asset.json";
import modeFunAsset from "@/assets/mode-fun.jpg.asset.json";
import layoutFunAsset from "@/assets/layout-fun.jpg.asset.json";
import modeEventAsset from "@/assets/mode-event.jpg.asset.json";
import layoutEventAsset from "@/assets/layout-event.jpg.asset.json";
import modeVideoAsset from "@/assets/mode-video.jpg.asset.json";
import layoutVideoAsset from "@/assets/layout-video.jpg.asset.json";
import luckyBagAsset from "@/assets/lucky-bag.jpg.asset.json";
import vipCardAsset from "@/assets/vip-card.jpg.asset.json";
import vipFrameAsset from "@/assets/vip-frame.webp.asset.json";
import party1Asset from "@/assets/party1.jpg.asset.json";
import party2Asset from "@/assets/party2.jpg.asset.json";
import party3Asset from "@/assets/party3.jpg.asset.json";
import party4Asset from "@/assets/party4.jpg.asset.json";

const avatar = avatarAsset.url;
const bg = bgAsset.url;
const bgChaebol = bgChaebolAsset.url;
const bgCrimson = bgCrimsonAsset.url;
const bgKing = bgKingAsset.url;
const bgIce = bgIceAsset.url;
const bgQueen = bgQueenAsset.url;
const bgThunder = bgThunderAsset.url;
const chestBlue = chestBlueAsset.url;
const chestGreen = chestGreenAsset.url;
const chestRed = chestRedAsset.url;
const chestWood = chestWoodAsset.url;
const event = eventAsset.url;
const winBanner = winBannerAsset.url;
const frames = framesAsset.url;
const guest1 = guest1Asset.url;
const guest2 = guest2Asset.url;
const guest3 = guest3Asset.url;
const fun = funAsset.url;
const gamepad = gamepadAsset.url;
const games = gamesAsset.url;
const gift = giftAsset.url;
const gifts = giftsAsset.url;
const modeChat = modeChatAsset.url;
const layoutChat = layoutChatAsset.url;
const modeCp = modeCpAsset.url;
const layoutCp = layoutCpAsset.url;
const modeMusic = modeMusicAsset.url;
const layoutMusic = layoutMusicAsset.url;
const modeParty = modePartyAsset.url;
const layoutParty = layoutPartyAsset.url;
const modeFun = modeFunAsset.url;
const layoutFun = layoutFunAsset.url;
const modeEvent = modeEventAsset.url;
const layoutEvent = layoutEventAsset.url;
const modeVideo = modeVideoAsset.url;
const layoutVideo = layoutVideoAsset.url;
const luckyBag = luckyBagAsset.url;
const vipCard = vipCardAsset.url;
const vipFrame = vipFrameAsset.url;
const party1 = party1Asset.url;
const party2 = party2Asset.url;
const party3 = party3Asset.url;
const party4 = party4Asset.url;

export const IMG = {
  avatar: avatar,
  bg: bg,
  chestBlue: chestBlue,
  chestGreen: chestGreen,
  chestRed: chestRed,
  chestWood: chestWood,
  event: event,
  frames: frames,
  fun: fun,
  gamepad: gamepad,
  games: games,
  gift: gift,
  gifts: gifts,
  winBanner: winBanner,
  luckyBag: luckyBag,
  vipCard: vipCard,
  vipFrame: vipFrame,
};

export type RoomIdentity = { name: string; uid: string; specialId?: string; avatarUrl: string; vip: number; wealth: number; city: string; gifts: number; fans: number; coins: number; roomName: string };
export let ME = { name: "مستخدم", uid: "0", vip: 0, wealth: 0, city: "", gifts: 0, fans: 0 };
export function setRoomUser(user: RoomIdentity) { ME = { name: user.name, uid: user.uid, vip: user.vip, wealth: user.wealth, city: user.city, gifts: user.gifts, fans: user.fans }; IMG.avatar = user.avatarUrl || IMG.avatar; }
export const START_COINS = 500000;

/** The VIP level whose golden winged frame is drawn around the photo. */
export const FRAMED_VIP = 6;

/** Other accounts already sitting in the room. */
export type Guest = { seat: number; name: string; img: string; uid: string; publicId?: string; specialId?: string; vip: number; wealth: number; city: string; gifts: number; fans: number };
/** The seat value of someone who is in the room but not on the mic. */
export const OFF_MIC = 0;
export const GUESTS: Guest[] = [];

/** Room modes: each one sets how many people can sit on the mic. */
export type RoomMode = { id: string; label: string; seats: number; icon: string; layout: string; isNew?: boolean };
export const ROOM_MODES: RoomMode[] = [
  { id: "chat", label: "دردشة", seats: 20, icon: modeChat, layout: layoutChat },
  { id: "cp", label: "CP", seats: 10, icon: modeCp, layout: layoutCp },
  { id: "music", label: "موسيقى", seats: 11, icon: modeMusic, layout: layoutMusic },
  { id: "party", label: "حفلة", seats: 8, icon: modeParty, layout: layoutParty },
  { id: "fun", label: "ترفيه", seats: 12, icon: modeFun, layout: layoutFun },
  { id: "event", label: "حدث", seats: 10, icon: modeEvent, layout: layoutEvent },
  { id: "video", label: "فيديو", seats: 8, icon: modeVideo, layout: layoutVideo, isNew: true },
];
export const DEFAULT_MODE = "chat";

export const LUCKY_BAGS = ["حقيبة ذهبية", "حقيبة الهدايا", "حقيبة عشوائية الحظ"];
export const LUCKY_PRICES = [77, 177, 777, 1777] as const;
export const LUCKY_COUNTS = [6, 8, 12, 20] as const;
export const LUCKY_DELAYS = [0, 5, 10, 20] as const;
export const PK_MINUTES = [5, 10, 20] as const;
export const PK_SIZES = ["1V1", "4V4", "6V6", "9V9"] as const;

// Only show games that are actually deployed and connected to the signed-in account.
export const GAMES = ["روليت 77", "عجلة المزرعة"];

export type Gift = { id: string; name: string; price: number; sprite?: number; emoji?: string; hot?: boolean; catalogId?: string; imageUrl?: string; mediaType?: string; catalogType?: string; bannerStyle?: string; luckyPercent?: number; durationMs?: number; displayScale?: number };

export type GiftBoxTab = "all" | "luck" | "famous";

export function giftBoxTabForGift(gift: Pick<Gift, "catalogType">): GiftBoxTab {
  const meta = String(gift.catalogType ?? "").toLowerCase();
  if (meta.includes("luck") || meta.includes("حظ") || meta.includes("lucky")) return "luck";
  if (meta.includes("famous") || meta.includes("مشاهير") || meta.includes("vip") || meta.includes("animated") || meta.includes("luxury") || meta.includes("فاخر")) return "famous";
  return "all";
}

const GIFT_SECTIONS: { id: string; label: string; gifts: Gift[] }[] = [
  {
    id: "normal",
    label: "عادة",
    gifts: [
      { id: "n-rose", name: "وردة", price: 10, sprite: 12 },
      { id: "n-heart", name: "قلب", price: 20, sprite: 13 },
      { id: "n-crown", name: "تاج", price: 500, sprite: 14 },
      { id: "n-ring", name: "خاتم", price: 1000, sprite: 15 },
    ],
  },
  {
    id: "gifts",
    label: "هدايا",
    gifts: [
      { id: "g-santa-ball", name: "كرة سانتا السحرية", price: 25500, sprite: 0, hot: true },
      { id: "g-globe", name: "كرة ثلجية لعيد الميلاد", price: 54000, sprite: 1, hot: true },
      { id: "g-factory", name: "مصنع هدايا", price: 84000, sprite: 2, hot: true },
      { id: "g-bag", name: "حقيبة الحظ", price: 1000, sprite: 4 },
    ],
  },
  {
    id: "vip",
    label: "مميزة",
    gifts: [
      { id: "g-dj", name: 'حفلة "دي جي"', price: 150000, sprite: 3, hot: true },
      { id: "g-car", name: "سيارة الأحلام", price: 192000, sprite: 5, hot: true },
      { id: "g-bouquet", name: "مفاجأة عيد الميلاد", price: 270000, sprite: 7, hot: true },
      { id: "g-train", name: "قطار سانتا السريع", price: 450000, sprite: 6, hot: true },
    ],
  },
  {
    id: "lucky",
    label: "هدايا الحظ",
    gifts: [
      { id: "l-ginger", name: "Gingerbread", price: 55, sprite: 8 },
      { id: "l-snowman", name: "Snowman Boss", price: 99, sprite: 9 },
      { id: "l-santa", name: "Santa Claus", price: 500, sprite: 10 },
      { id: "l-deer", name: "Cute Deer", price: 200, sprite: 11 },
      { id: "l-rose", name: "Pink Rose", price: 35, sprite: 12 },
      { id: "l-heart", name: "Love Heart", price: 100, sprite: 13 },
      { id: "l-crown", name: "Royal Crown", price: 50, sprite: 14 },
      { id: "l-ring", name: "Diamond Ring", price: 100, sprite: 15 },
    ],
  },
];

/** Gifts shown on one page of the gift box: 3 rows of 4. A 13th gift starts a new page. */
export const GIFTS_PER_PAGE = 12;

export const GIFT_TABS = [{ id: "all", label: "الكل", gifts: GIFT_SECTIONS.flatMap((t) => t.gifts) }, ...GIFT_SECTIONS];

export const VIP_GIFT_IDS = new Set(GIFT_SECTIONS.find((t) => t.id === "vip")?.gifts.map((g) => g.id));

/** Gift counts at which the gift strip changes its design and colour. */
export const GIFT_STRIP_TIERS = [10, 50, 100];

export const EMOJI_TABS = [
  { id: "default", label: "إفتراضي", items: ["💖", "🎲", "🪙", "✌️", "🎰", "😂", "🥰", "😘", "🤭", "🤗", "👋", "🙌", "🙏", "😎", "😆"] },
  { id: "cp", label: "CP", items: ["💑", "💞", "💍", "🌹", "💌", "💘", "🫶", "😍", "💋", "🥂"] },
];

export const PARTIES = [
  { img: party1, count: 20, name: "انت عسل قلبي" },
  { img: party2, count: 14, name: "سهرة الليل" },
  { img: party3, count: 20, name: "وكالة القيصر" },
  { img: party4, count: 23, name: "وكيل الشحن" },
];

/** Coins spent in one send from which a gift is announced in every room. */
export const LUXURY_GIFT_MIN = 100000;

/** Coins at which the strip changes design: luxury, royal, legendary. */
export const LUXURY_TIERS = [LUXURY_GIFT_MIN, 300000, 500000];

/** Luxury gifts sent in other rooms, shown as they pass. */
export const LUXURY_FEED = [
  { from: "الزعيم", img: guest1, to: "ملاك", giftId: "g-dj", qty: 1, room: "انت عسل قلبي" },
  { from: "سلطان الشام", img: guest3, to: "أميرة الورد", giftId: "g-train", qty: 1, room: "وكالة القيصر" },
  { from: "نجمة بغداد", img: guest2, to: "أبو ريان", giftId: "g-car", qty: 3, room: "سهرة الليل" },
].flatMap((f, i) => {
  const gift = GIFT_TABS[0]?.gifts.find((g) => g.id === f.giftId);
  return gift ? [{ id: -1 - i, from: f.from, img: f.img, to: f.to, gift, qty: f.qty, room: f.room, total: gift.price * f.qty }] : [];
});

export const WINNERS = [
  { name: "ليث حجو", amount: 720000, game: "pinata 2", icon: 5 },
  { name: "gabar01", amount: 44000, game: "Poker Ace", icon: 2 },
  { name: "FOFA", amount: 40000, game: "Original 777", icon: 0 },
];

export const LEVELS = [
  { img: IMG.chestWood, hue: 0, owner: 42000, mult: 2, member: 9000, need: 50000 },
  { img: IMG.chestGreen, hue: 0, owner: 210000, mult: 3, member: 30000, need: 200000 },
  { img: IMG.chestBlue, hue: 0, owner: 630000, mult: 3, member: 60000, need: 600000 },
  { img: IMG.chestWood, hue: 200, owner: 1260000, mult: 4, member: 100000, need: 1500000 },
  { img: IMG.chestGreen, hue: 120, owner: 2100000, mult: 4, member: 150000, need: 3000000 },
  { img: IMG.chestBlue, hue: 90, owner: 3150000, mult: 5, member: 220000, need: 6000000 },
  { img: IMG.chestWood, hue: 25, owner: 4500000, mult: 5, member: 300000, need: 12000000 },
  { img: IMG.chestRed, hue: 0, owner: 6300000, mult: 6, member: 450000, need: 25000000 },
];

export const ANNOUNCEMENT =
  "اعلان رسمي: يروّج التطبيق للدردشة المتحضرة والأصدقاء، إذا كان اسم الغرفة والغطاء والمحتوى والتعليق يحتوي على ابتذال وإغراء وسياسة وما إلى ذلك، فستتم معاقبتك؛ احذر من السلوكيات الاحتيالية مثل تخزين القيمة وحماية سلامة الممتلكات وتجنب الخسائر؛ يقوم المفتشون بإجراء عمليات تفتيش عبر الإنترنت على مدار 24 ساعة";

export type Background = { id: string; name: string; img: string; price: number; days: number };
export const CUSTOM_BG_PRICE = 3000;
export const BACKGROUNDS: Background[] = [
  { id: "default", name: "الموضوع الافتراضي", img: IMG.bg, price: 0, days: 0 },
  { id: "golden-king", name: "Golden King", img: bgKing, price: 450000, days: 7 },
  { id: "purple-queen", name: "Purple Queen", img: bgQueen, price: 300000, days: 7 },
  { id: "chaebol-tycoon", name: "Chaebol Tycoon", img: bgChaebol, price: 90000, days: 7 },
  { id: "ice-warrior", name: "Ice Warrior", img: bgIce, price: 180000, days: 7 },
  { id: "crimson-moon", name: "Crimson Moon", img: bgCrimson, price: 30000, days: 7 },
  { id: "thunder-boss", name: "Thunder Boss", img: bgThunder, price: 60000, days: 7 },
];

export const FRAMES = [
  "Christmas Room Frame", "Ramadan Purple Frame", "TOP1 Community Frame", "Royal Purple",
  "Royal Green", "Royal Blue", "Royal Red", "Football Star",
];

/** The badge shown beside a member's name. */
export type MemberTag = { text: string; style: string };
export const DEFAULT_TAG: MemberTag = { text: "مجموعة العضوية 01", style: "blue" };
export const TAG_STYLES = [
  { id: "blue", label: "أزرق", cls: "member-badge" },
  { id: "gold", label: "ذهبي", cls: "member-badge-gold" },
  { id: "rose", label: "وردي", cls: "member-badge-rose" },
  { id: "mint", label: "أخضر", cls: "member-badge-mint" },
];
