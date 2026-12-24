import { describe, expect, it } from "vitest";

import { canAfford } from "@/lib/store-catalog";
import { VIP_LEVELS, checkVipPurchase, privilegesAt } from "@/lib/vip-catalog";
import { COIN_PACKAGES, RECHARGE_STATUS_LABEL, canExchange, canRequestRecharge, diamondsForCoins, periodRange } from "@/lib/wallet-catalog";

describe("wallet", () => {
  it("sells coin packages at the listed prices", () => {
    expect(COIN_PACKAGES.map((p) => [p.coins, p.priceEgp])).toEqual([
      [30000, 56.99],
      [150000, 279.99],
      [600000, 1149.99],
      [1500000, 2849.99],
      [3000000, 5699.99],
      [6000000, 11399.99],
    ]);
  });

  it("exchanges two diamonds for one coin", () => {
    expect(diamondsForCoins(300000)).toBe(600000);
    expect(diamondsForCoins(6000000)).toBe(12000000);
  });

  it("refuses an exchange the diamond balance cannot cover", () => {
    expect(canExchange(0, 300000)).toBe(false);
    expect(canExchange(599999, 300000)).toBe(false);
    expect(canExchange(600000, 300000)).toBe(true);
    expect(canExchange(600000, 0)).toBe(false);
  });

  it("shows the host period as the days before today", () => {
    expect(periodRange(new Date(2026, 11, 23), 7)).toBe("16/12/2026-23/12/2026");
  });

  it("allows one waiting recharge request at a time, for listed packages only", () => {
    expect(canRequestRecharge(30000, [])).toBe(true);
    expect(canRequestRecharge(30000, ["approved", "rejected"])).toBe(true);
    expect(canRequestRecharge(30000, ["pending"])).toBe(false);
    expect(canRequestRecharge(12345, [])).toBe(false);
  });

  it("tells the account whether the recharge was done or refused", () => {
    expect(RECHARGE_STATUS_LABEL.approved).toBe("تم الشحن");
    expect(RECHARGE_STATUS_LABEL.rejected).toBe("تم الرفض");
  });

  it("sells a store item only when the balance covers its price", () => {
    expect(canAfford(99998, 99999)).toBe(false);
    expect(canAfford(99999, 99999)).toBe(true);
  });

  it("prices the ten VIP levels as listed", () => {
    expect(VIP_LEVELS.map((v) => v.price)).toEqual([300000, 3000000, 6000000, 12000000, 24000000, 30000000, 42000000, 54000000, 66000000, 78000000]);
  });

  it("refuses a VIP level below the running one or above the balance", () => {
    expect(checkVipPurchase(300000, 1, 0)).toBe("ok");
    expect(checkVipPurchase(299999, 1, 0)).toBe("short");
    expect(checkVipPurchase(99000000, 1, 2)).toBe("lower");
    expect(checkVipPurchase(3000000, 2, 2)).toBe("ok");
  });

  it("gives every higher VIP level all lower privileges and more", () => {
    for (let level = 2; level <= 10; level += 1) {
      const lower = privilegesAt(level - 1);
      const higher = privilegesAt(level);
      expect(higher).toEqual(expect.arrayContaining(lower));
      expect(higher.length).toBeGreaterThan(lower.length);
    }
    expect(privilegesAt(10)).toHaveLength(14);
  });
});
