/** Gold coin packages and their prices in Egyptian pounds. */
export const COIN_PACKAGES = [
  { coins: 30000, priceEgp: 56.99 },
  { coins: 150000, priceEgp: 279.99 },
  { coins: 600000, priceEgp: 1149.99 },
  { coins: 1500000, priceEgp: 2849.99 },
  { coins: 3000000, priceEgp: 5699.99 },
  { coins: 6000000, priceEgp: 11399.99 },
] as const;

/** Coin amounts offered when exchanging diamonds for coins. */
export const EXCHANGE_OPTIONS = [300000, 1500000, 2100000, 3000000, 4500000, 6000000] as const;

export const DIAMONDS_PER_COIN = 2;

export function diamondsForCoins(coins: number): number {
  return coins * DIAMONDS_PER_COIN;
}

/** An exchange needs a whole positive coin amount and enough diamonds to pay for it. */
export function canExchange(diamondBalance: number, coins: number): boolean {
  return Number.isInteger(coins) && coins > 0 && diamondBalance >= diamondsForCoins(coins);
}

const egp = new Intl.NumberFormat("ar-EG", { style: "currency", currency: "EGP" });

export function formatEgp(amount: number): string {
  return egp.format(amount);
}

const dayMonthYear = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;

/** The period that ends today and starts the given number of days earlier, as d/m/yyyy-d/m/yyyy. */
export function periodRange(today: Date, days: number): string {
  const start = new Date(today);
  start.setDate(start.getDate() - days);
  return `${dayMonthYear(start)}-${dayMonthYear(today)}`;
}

export type RechargeStatus = "pending" | "approved" | "rejected";

/** What the account and the manager read on a recharge request. */
export const RECHARGE_STATUS_LABEL: Record<RechargeStatus, string> = {
  pending: "قيد المراجعة",
  approved: "تم الشحن",
  rejected: "تم الرفض",
};

export function asRechargeStatus(value: string): RechargeStatus {
  return value === "approved" || value === "rejected" ? value : "pending";
}

/** A new request is allowed for a listed package while no earlier request is still waiting. */
export function canRequestRecharge(coins: number, statuses: readonly string[]): boolean {
  return COIN_PACKAGES.some((p) => p.coins === coins) && !statuses.includes("pending");
}

export function priceForCoins(coins: number): number | null {
  return COIN_PACKAGES.find((p) => p.coins === coins)?.priceEgp ?? null;
}
