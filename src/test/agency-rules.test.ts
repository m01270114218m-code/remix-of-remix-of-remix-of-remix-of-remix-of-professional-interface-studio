import { describe, expect, it } from "vitest";

import { canRequestAfterExit, cleanTopic } from "@/lib/rooms-data";

describe("Leaving an agency", () => {
  it("allows another agency only from the day after leaving, Cairo time", () => {
    const left = "2026-12-24T10:00:00Z";

    expect(canRequestAfterExit(left, new Date("2026-12-24T21:00:00Z"))).toBe(false);
    // 22:30 UTC is already the next day in Cairo (UTC+2).
    expect(canRequestAfterExit(left, new Date("2026-12-24T22:30:00Z"))).toBe(true);
    expect(canRequestAfterExit(null, new Date(left))).toBe(true);
  });
});

describe("Moment topic", () => {
  it("is stored without the # sign, and empty means no topic", () => {
    expect(cleanTopic(" #عيد ")).toBe("عيد");
    expect(cleanTopic("#")).toBeNull();
  });
});
