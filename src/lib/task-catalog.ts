/** Where «لاكمال» takes the user; "soon" marks tasks done inside voice rooms, which are not built yet. */
export type TaskGo = "me" | "moments" | "store" | "wallet" | "soon";
export type TaskId = "mic3" | "gift1" | "follow3" | "checkin" | "room10" | "mic10" | "spend100" | "recharge1" | "recharge3000";
export type Task = { id: TaskId; title: string; reward: string; amount: number; days: number; go: TaskGo };

export const FOLLOW_TASK_TARGET = 3;

export const BEGINNER_TASKS: Task[] = [
  { id: "mic3", title: "3 دقيقة على الميك", reward: "hi", amount: 1, days: 3, go: "soon" },
  { id: "gift1", title: "أرسل هدايا 1 مرات في الغرفة", reward: "قبعات الحفلة", amount: 1, days: 3, go: "soon" },
  { id: "follow3", title: "متابعة 3 أصدقاء", reward: "أضواء كاشفة", amount: 1, days: 3, go: "moments" },
];

export const DAILY_TASKS: Task[] = [
  { id: "checkin", title: "تسجيل الحضور", reward: "خذ هدية مفاجأة", amount: 1, days: 180, go: "me" },
  { id: "room10", title: "نشط في الغرفة لمدة 10 دقائق", reward: "بالونات سيمفونية", amount: 1, days: 3, go: "soon" },
  { id: "mic10", title: "10 دقيقة على الميك", reward: "رسالة حب", amount: 1, days: 3, go: "soon" },
  { id: "spend100", title: "أنفق 100 قطعة نقدية", reward: "مصاصات مخلب القط", amount: 1, days: 3, go: "store" },
  { id: "recharge1", title: "اكمال 1 عملية شحن", reward: "أول وعاء من الذهب", amount: 1, days: 3, go: "wallet" },
  { id: "recharge3000", title: "الشحن التراكمي ليوم واحد 3000 العملات الذهبية", reward: "عزف على الطبول", amount: 3, days: 3, go: "wallet" },
];

/** Progress comes from the signed-in user's own Supabase activity and ledgers. */
export type TaskProgress = {
  following: number;
  checkedInToday: boolean;
  giftsSent: number;
  roomSeconds: number;
  micSeconds: number;
  coinsSpent: number;
  rechargeCount: number;
  rechargeCoins: number;
};

export function taskDone(id: TaskId, state: TaskProgress): boolean {
  switch (id) {
    case "mic3": return state.micSeconds >= 180;
    case "gift1": return state.giftsSent >= 1;
    case "follow3": return state.following >= FOLLOW_TASK_TARGET;
    case "checkin": return state.checkedInToday;
    case "room10": return state.roomSeconds >= 600;
    case "mic10": return state.micSeconds >= 600;
    case "spend100": return state.coinsSpent >= 100;
    case "recharge1": return state.rechargeCount >= 1;
    case "recharge3000": return state.rechargeCoins >= 3000;
  }
}
