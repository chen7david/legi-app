import { describe, expect, it } from "vitest";
import { localISODate } from "./dates";

describe("localISODate", () => {
  it("uses the local calendar date rather than the UTC date", () => {
    const lateEvening = new Date(2026, 11, 17, 23, 30);
    expect(localISODate(lateEvening)).toBe("2026-12-17");
  });

  it("uses the local calendar date just after midnight", () => {
    const earlyMorning = new Date(2026, 11, 18, 0, 15);
    expect(localISODate(earlyMorning)).toBe("2026-12-18");
  });
});
