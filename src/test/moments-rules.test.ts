import { describe, expect, it } from "vitest";

import { canPublishMoment } from "@/lib/rooms-data";

describe("publishing a moment", () => {
  it("needs text or at least one photo", () => {
    expect(canPublishMoment("   ", 0)).toBe(false);
    expect(canPublishMoment("مرحبا", 0)).toBe(true);
    expect(canPublishMoment("", 1)).toBe(true);
  });

  it("allows at most 4 photos", () => {
    expect(canPublishMoment("", 4)).toBe(true);
    expect(canPublishMoment("", 5)).toBe(false);
  });

  it("allows at most 280 characters", () => {
    expect(canPublishMoment("ا".repeat(280), 0)).toBe(true);
    expect(canPublishMoment("ا".repeat(281), 0)).toBe(false);
  });
});
