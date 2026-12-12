import { describe, expect, it } from "vitest";
import {
  normalizeFrankfurterResponse,
  normalizeOpenExchangeRatesResponse,
} from "./fx-rate.service";

describe("FX rate normalization", () => {
  it("normalizes an ECB-backed snapshot without converting amounts", () => {
    const result = normalizeFrankfurterResponse({
      amount: 1,
      base: "cad",
      date: "2026-12-11",
      rates: { USD: 0.69699, EUR: 0.64416, BAD: -1 },
    } as never, "2026-12-12T12:00:00.000Z");

    expect(result.base).toBe("CAD");
    expect(result.source).toBe("ECB reference rate via Frankfurter");
    expect(result.rates).toEqual({ USD: 0.69699, EUR: 0.64416 });
  });

  it("normalizes the broad fallback provider and rejects unsuccessful responses", () => {
    expect(normalizeOpenExchangeRatesResponse({
      result: "success",
      base_code: "CAD",
      time_last_update_utc: "Sat, 12 Dec 2026 00:02:32 +0000",
      rates: { USD: 0.695943, CNY: 4.655668 },
    } as never, "2026-12-12T12:00:00.000Z")).toMatchObject({
      base: "CAD",
      date: "2026-12-12",
      source: "Open Exchange Rates API",
    });

    expect(() => normalizeOpenExchangeRatesResponse({
      result: "error",
      base_code: "CAD",
      time_last_update_utc: "Sat, 12 Dec 2026 00:02:32 +0000",
      rates: {},
    } as never, "2026-12-12T12:00:00.000Z")).toThrow("unsuccessful");
  });
});
