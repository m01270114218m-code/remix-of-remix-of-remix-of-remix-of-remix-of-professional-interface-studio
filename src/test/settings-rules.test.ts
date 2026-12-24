import { describe, expect, it } from "vitest";

import { ageFrom, canBan, canBlock, canSendSuggestion, isValidBirthday } from "@/lib/rooms-data";

describe("settings", () => {
  it("lets a signed-in user block others but never themselves", () => {
    expect(canBlock("a", "b")).toBe(true);
    expect(canBlock("a", "a")).toBe(false);
    expect(canBlock(null, "b")).toBe(false);
  });

  it("accepts a suggestion with a problem type and text of at most 280 characters", () => {
    expect(canSendSuggestion("اقتراح", "  ")).toBe(false);
    expect(canSendSuggestion(null, "نص")).toBe(false);
    expect(canSendSuggestion("سؤال", "نص")).toBe(true);
    expect(canSendSuggestion("اقتراح", "ا".repeat(280))).toBe(true);
    expect(canSendSuggestion("اقتراح", "ا".repeat(281))).toBe(false);
  });

  it("lets only a manager ban, and never their own account", () => {
    expect(canBan(true, "admin", "other")).toBe(true);
    expect(canBan(false, "user", "other")).toBe(false);
    expect(canBan(true, "admin", "admin")).toBe(false);
    expect(canBan(true, null, "other")).toBe(false);
  });

  it("works out the age from the birthday and refuses impossible birthdays", () => {
    const today = new Date(2026, 11, 23);
    expect(ageFrom("1996-01-01", today)).toBe(30);
    expect(ageFrom("1996-12-24", today)).toBe(29);
    expect(isValidBirthday("1996-01-01", today)).toBe(true);
    expect(isValidBirthday("2026-12-24", today)).toBe(false);
    expect(isValidBirthday("1800-01-01", today)).toBe(false);
    expect(isValidBirthday("غير تاريخ", today)).toBe(false);
  });
});
