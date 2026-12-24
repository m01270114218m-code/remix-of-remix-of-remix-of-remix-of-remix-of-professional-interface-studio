import { CalendarCheck, Coins, Flower2, Gift, Mic, Star, UserPlus, Wallet, type LucideIcon } from "lucide-react";

/** Where «لاكمال» takes the user; "soon" marks tasks done inside voice rooms, which are not built yet. */
export type TaskGo = "me" | "moments" | "store" | "wallet" | "soon";
export type TaskId = "mic3" | "gift1" | "follow3" | "checkin" | "room10" | "mic10" | "spend100" | "recharge1" | "recharge3000";
export type Task = { id: TaskId; title: string; reward: string; amount: number; days: number; icon: LucideIcon; tone: string; go: TaskGo };

export const FOLLOW_TASK_TARGET = 3;

export const BEGINNER_TASKS: Task[] = [
  { id: "mic3", title: "3 دقيقة على الميك", reward: "hi", amount: 1, days: 3, icon: Mic, tone: "bg-tile-teal", go: "soon" },
  { id: "gift1", title: "أرسل هدايا 1 مرات في الغرفة", reward: "قبعات الحفلة", amount: 1, days: 3, icon: Gift, tone: "bg-tile-red", go: "soon" },
  { id: "follow3", title: "متابعة 3 أصدقاء", reward: "أضواء كاشفة", amount: 1, days: 3, icon: UserPlus, tone: "bg-tile-violet", go: "moments" },
];

export const DAILY_TASKS: Task[] = [
  { id: "checkin", title: "تسجيل الحضور", reward: "خذ هدية مفاجأة", amount: 1, days: 180, icon: CalendarCheck, tone: "bg-tile-blue", go: "me" },
  { id: "room10", title: "نشط في الغرفة لمدة 10 دقائق", reward: "بالونات سيمفونية", amount: 1, days: 3, icon: Flower2, tone: "bg-leaf", go: "soon" },
  { id: "mic10", title: "10 دقيقة على الميك", reward: "رسالة حب", amount: 1, days: 3, icon: Mic, tone: "bg-tile-teal", go: "soon" },
  { id: "spend100", title: "أنفق 100 قطعة نقدية", reward: "مصاصات مخلب القط", amount: 1, days: 3, icon: Star, tone: "bg-tile-red", go: "store" },
  { id: "recharge1", title: "اكمال 1 عملية شحن", reward: "أول وعاء من الذهب", amount: 1, days: 3, icon: Wallet, tone: "bg-tile-blue", go: "wallet" },
  { id: "recharge3000", title: "الشحن التراكمي ليوم واحد 3000 العملات الذهبية", reward: "عزف على الطبول", amount: 3, days: 3, icon: Coins, tone: "bg-tile-violet", go: "wallet" },
];

/** The tasks the app can already tell are finished: following three people, and today's sign-in. */
export function taskDone(id: TaskId, state: { following: number; checkedInToday: boolean }): boolean {
  if (id === "follow3") return state.following >= FOLLOW_TASK_TARGET;
  if (id === "checkin") return state.checkedInToday;
  return false;
}
