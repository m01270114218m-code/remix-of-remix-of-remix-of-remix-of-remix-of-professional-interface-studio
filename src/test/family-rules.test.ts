import { describe, expect, it } from "vitest";

import { canCreateFamily, canFollow, canRenameFamily, cpAction, dailyAvailable, familyJoinState } from "@/lib/rooms-data";
import { taskDone } from "@/lib/task-catalog";
import { WEALTH_ROWS, WEALTH_TIERS, WEALTH_TOTALS, wealthLevel, wealthTier, wealthToNext } from "@/lib/wealth-catalog";

describe("families", () => {
  it("needs a name of 1-30 letters and a badge of 1-15 letters", () => {
    expect(canCreateFamily("  ", "ملصق")).toBe(false);
    expect(canCreateFamily("عائلة", "")).toBe(false);
    expect(canCreateFamily("ا".repeat(30), "ا".repeat(15))).toBe(true);
    expect(canCreateFamily("ا".repeat(31), "ملصق")).toBe(false);
    expect(canCreateFamily("عائلة", "ا".repeat(16))).toBe(false);
  });

  it("joins open families directly, asks for approval otherwise, and stops at 30 members or one family", () => {
    const open = { id: "f", approval_required: false, members: 4 };
    const closed = { id: "f", approval_required: true, members: 4 };
    expect(familyJoinState(open, null, false)).toBe("join");
    expect(familyJoinState(closed, null, false)).toBe("request");
    expect(familyJoinState(closed, null, true)).toBe("requested");
    expect(familyJoinState({ ...open, members: 30 }, null, false)).toBe("full");
    expect(familyJoinState(open, "f", false)).toBe("member");
    expect(familyJoinState(open, "other", false)).toBe("elsewhere");
  });
});

describe("family owner settings", () => {
  it("lets the name or badge change once a month", () => {
    const now = Date.parse("2026-12-24T00:00:00Z");
    expect(canRenameFamily(null, now)).toBe(true);
    expect(canRenameFamily("2026-12-01T00:00:00Z", now)).toBe(false);
    expect(canRenameFamily("2026-11-24T00:00:00Z", now)).toBe(true);
  });
});

describe("tasks", () => {
  it("finishes the follow task at 3 friends and the attendance task after today's sign-in", () => {
    expect(taskDone("follow3", { following: 2, checkedInToday: false })).toBe(false);
    expect(taskDone("follow3", { following: 3, checkedInToday: false })).toBe(true);
    expect(taskDone("checkin", { following: 0, checkedInToday: true })).toBe(true);
    expect(taskDone("mic3", { following: 9, checkedInToday: true })).toBe(false);
  });
});

describe("wealth emblems", () => {
  it("gives level 0 the silver emblem and every band of levels its own colour", () => {
    expect(wealthTier(0).name).toBe("فضي");
    expect(wealthTier(9).from).toBe(1);
    expect(wealthTier(10).from).toBe(10);
    expect(wealthTier(100).from).toBe(90);
    expect(new Set(WEALTH_TIERS.map((t) => `${t.hue}/${t.chroma}`)).size).toBe(WEALTH_TIERS.length);
  });
});

describe("wealth levels", () => {
  it("has 100 levels with the totals from the reference table", () => {
    expect(WEALTH_TOTALS).toHaveLength(100);
    expect(WEALTH_TOTALS[0]).toBe(30000);
    expect(WEALTH_ROWS[12]).toEqual({ level: 13, total: 2400000, step: 450000 });
    expect(WEALTH_ROWS[26]).toEqual({ level: 27, total: 30000000, step: 30000000 });
    expect(WEALTH_ROWS[79]).toEqual({ level: 80, total: 31950000000, step: 1800000000 });
    expect(WEALTH_ROWS[99]).toEqual({ level: 100, total: 79500000000, step: null });
  });

  it("starts at level 0 needing 30000 for the first level", () => {
    expect(wealthLevel(0)).toBe(0);
    expect(wealthToNext(0)).toBe(30000);
    expect(wealthLevel(30000)).toBe(1);
    expect(wealthToNext(79500000000)).toBeNull();
  });
});

describe("CP", () => {
  it("lets a signed-in visitor confess only when both accounts are free, once per pair", () => {
    expect(cpAction("a", "b", false, false, null)).toBe("confess");
    expect(cpAction("a", "b", false, false, "sent")).toBe("sent");
    expect(cpAction("a", "b", false, false, "incoming")).toBe("incoming");
    expect(cpAction(null, "b", false, false, null)).toBe("none");
    expect(cpAction("a", "a", false, false, null)).toBe("none");
    expect(cpAction("a", "b", true, false, null)).toBe("none");
    expect(cpAction("a", "b", false, true, null)).toBe("none");
  });
});

describe("following accounts", () => {
  it("lets a signed-in account follow others but not itself", () => {
    expect(canFollow("a", "b")).toBe(true);
    expect(canFollow("a", "a")).toBe(false);
    expect(canFollow(null, "b")).toBe(false);
  });
});

describe("daily sign-in", () => {
  it("opens again 24 hours after the last sign-in", () => {
    const last = "2026-12-23T10:00:00Z";
    const at = (iso: string) => new Date(iso).getTime();
    expect(dailyAvailable(null, at(last))).toBe(true);
    expect(dailyAvailable(last, at("2026-12-23T10:00:01Z"))).toBe(false);
    expect(dailyAvailable(last, at("2026-12-24T09:59:59Z"))).toBe(false);
    expect(dailyAvailable(last, at("2026-12-24T10:00:00Z"))).toBe(true);
  });
});
