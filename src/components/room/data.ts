import avatar from "@/assets/avatar.jpg.asset.json";
import bg from "@/assets/bg.jpg.asset.json";
import bgChaebol from "@/assets/bg-chaebol-tycoon.jpg.asset.json";
import bgCrimson from "@/assets/bg-crimson-moon.jpg.asset.json";
import bgKing from "@/assets/bg-golden-king.jpg.asset.json";
import bgIce from "@/assets/bg-ice-warrior.jpg.asset.json";
import bgQueen from "@/assets/bg-purple-queen.jpg.asset.json";
import bgThunder from "@/assets/bg-thunder-boss.jpg.asset.json";
import chestBlue from "@/assets/chest-blue.png.asset.json";
import chestGreen from "@/assets/chest-green.png.asset.json";
import chestRed from "@/assets/chest-red.png.asset.json";
import chestWood from "@/assets/chest-wood.png.asset.json";
import event from "@/assets/event.jpg.asset.json";
import winBanner from "@/assets/win-banner.webp.asset.json";
import frames from "@/assets/frames.jpg.asset.json";
import guest1 from "@/assets/guest1.jpg.asset.json";
import guest2 from "@/assets/guest2.jpg.asset.json";
import guest3 from "@/assets/guest3.jpg.asset.json";
import fun from "@/assets/fun.jpg.asset.json";
import gamepad from "@/assets/gamepad.png.asset.json";
import games from "@/assets/games.jpg.asset.json";
import gift from "@/assets/gift.png.asset.json";
import gifts from "@/assets/gifts-clear.webp.asset.json";
import modeChat from "@/assets/mode-chat.jpg.asset.json";
import layoutChat from "@/assets/layout-chat.jpg.asset.json";
import modeCp from "@/assets/mode-cp.jpg.asset.json";
import layoutCp from "@/assets/layout-cp.jpg.asset.json";
import modeMusic from "@/assets/mode-music.jpg.asset.json";
import layoutMusic from "@/assets/layout-music.jpg.asset.json";
import modeParty from "@/assets/mode-party.jpg.asset.json";
import layoutParty from "@/assets/layout-party.jpg.asset.json";
import modeFun from "@/assets/mode-fun.jpg.asset.json";
import layoutFun from "@/assets/layout-fun.jpg.asset.json";
import modeEvent from "@/assets/mode-event.jpg.asset.json";
import layoutEvent from "@/assets/layout-event.jpg.asset.json";
import modeVideo from "@/assets/mode-video.jpg.asset.json";
import layoutVideo from "@/assets/layout-video.jpg.asset.json";
import luckyBag from "@/assets/lucky-bag.jpg.asset.json";
import vipCard from "@/assets/vip-card.jpg.asset.json";
import vipFrame from "@/assets/vip-frame.webp.asset.json";
import party1 from "@/assets/party1.jpg.asset.json";
import party2 from "@/assets/party2.jpg.asset.json";
import party3 from "@/assets/party3.jpg.asset.json";
import party4 from "@/assets/party4.jpg.asset.json";

export const IMG = {
  avatar: avatar.url,
  bg: bg.url,
  chestBlue: chestBlue.url,
  chestGreen: chestGreen.url,
  chestRed: chestRed.url,
  chestWood: chestWood.url,
  event: event.url,
  frames: frames.url,
  fun: fun.url,
  gamepad: gamepad.url,
  games: games.url,
  gift: gift.url,
  gifts: gifts.url,
  winBanner: winBanner.url,
  luckyBag: luckyBag.url,
  vipCard: vipCard.url,
  vipFrame: vipFrame.url,
};

export const ME = { name: "مـحـ✗ـدش عـاجبنـے..}", uid: "1016349", vip: 6, wealth: 16, city: "الموصل", gifts: 26, fans: 85 };
export const START_COINS = 500000;

/** The VIP level whose golden winged frame is drawn around the photo. */
export const FRAMED_VIP = 6;

/** Other accounts already sitting in the room. */
export type Guest = { seat: number; name: string; img: string; uid: string; vip: number; wealth: number; city: string; gifts: number; fans: number };
/** The seat value of someone who is in the room but not on the mic. */
export const OFF_MIC = 0;
export const GUESTS: Guest[] = [
  { seat: 2, name: "أبو فهد", img: guest1.url, uid: "1926004", vip: 6, wealth: 16, city: "الموصل", gifts: 26, fans: 85 },
  { seat: 4, name: "ملكة الليل", img: guest2.url, uid: "1873310", vip: 4, wealth: 11, city: "بغداد", gifts: 14, fans: 212 },
  { seat: 7, name: "القيصر", img: guest3.url, uid: "1650927", vip: 5, wealth: 13, city: "دمشق", gifts: 9, fans: 47 },
  { seat: OFF_MIC, name: "نور الهدى", img: party1.url, uid: "1774412", vip: 3, wealth: 8, city: "عمّان", gifts: 5, fans: 31 },
  { seat: OFF_MIC, name: "صقر الجنوب", img: party4.url, uid: "1590836", vip: 2, wealth: 6, city: "البصرة", gifts: 3, fans: 18 },
];

/** Room modes: each one sets how many people can sit on the mic. */
export type RoomMode = { id: string; label: string; seats: number; icon: string; layout: string; isNew?: boolean };
export const ROOM_MODES: RoomMode[] = [
  { id: "chat", label: "دردشة", seats: 20, icon: modeChat.url, layout: layoutChat.url },
  { id: "cp", label: "CP", seats: 10, icon: modeCp.url, layout: layoutCp.url },
  { id: "music", label: "موسيقى", seats: 11, icon: modeMusic.url, layout: layoutMusic.url },
  { id: "party", label: "حفلة", seats: 8, icon: modeParty.url, layout: layoutParty.url },
  { id: "fun", label: "ترفيه", seats: 12, icon: modeFun.url, layout: layoutFun.url },
  { id: "event", label: "حدث", seats: 10, icon: modeEvent.url, layout: layoutEvent.url },
  { id: "video", label: "فيديو", seats: 8, icon: modeVideo.url, layout: layoutVideo.url, isNew: true },
];
export const DEFAULT_MODE = "chat";

export const LUCKY_BAGS = ["حقيبة ذهبية", "حقيبة الهدايا", "حقيبة عشوائية الحظ"];
export const LUCKY_PRICES = [77, 177, 777, 1777] as const;
export const LUCKY_COUNTS = [6, 8, 12, 20] as const;
export const LUCKY_DELAYS = [0, 5, 10, 20] as const;
export const PK_MINUTES = [5, 10, 20] as const;
export const PK_SIZES = ["1V1", "4V4", "6V6", "9V9"] as const;

export const GAMES = [
  "JackpotStar", "SantaGifts", "Blackjack", "FishQuest",
  "DICE", "KingOfBeasts", "CrashRocket", "Roulette",
  "Lucky77", "Greedy", "PirateChest", "SweetBonanza",
  "Olympus", "FortuneBingo", "PearlBet", "EgyptSlot",
];

export type Gift = { id: string; name: string; price: number; sprite?: number; emoji?: string; hot?: boolean };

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
  { img: party1.url, count: 20, name: "انت عسل قلبي" },
  { img: party2.url, count: 14, name: "سهرة الليل" },
  { img: party3.url, count: 20, name: "وكالة القيصر" },
  { img: party4.url, count: 23, name: "وكيل الشحن" },
];

/** Coins spent in one send from which a gift is announced in every room. */
export const LUXURY_GIFT_MIN = 100000;

/** Coins at which the strip changes design: luxury, royal, legendary. */
export const LUXURY_TIERS = [LUXURY_GIFT_MIN, 300000, 500000];

/** Luxury gifts sent in other rooms, shown as they pass. */
export const LUXURY_FEED = [
  { from: "الزعيم", img: guest1.url, to: "ملاك", giftId: "g-dj", qty: 1, room: "انت عسل قلبي" },
  { from: "سلطان الشام", img: guest3.url, to: "أميرة الورد", giftId: "g-train", qty: 1, room: "وكالة القيصر" },
  { from: "نجمة بغداد", img: guest2.url, to: "أبو ريان", giftId: "g-car", qty: 3, room: "سهرة الليل" },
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
  { id: "golden-king", name: "Golden King", img: bgKing.url, price: 450000, days: 7 },
  { id: "purple-queen", name: "Purple Queen", img: bgQueen.url, price: 300000, days: 7 },
  { id: "chaebol-tycoon", name: "Chaebol Tycoon", img: bgChaebol.url, price: 90000, days: 7 },
  { id: "ice-warrior", name: "Ice Warrior", img: bgIce.url, price: 180000, days: 7 },
  { id: "crimson-moon", name: "Crimson Moon", img: bgCrimson.url, price: 30000, days: 7 },
  { id: "thunder-boss", name: "Thunder Boss", img: bgThunder.url, price: 60000, days: 7 },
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
