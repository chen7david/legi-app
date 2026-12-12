import { describe, expect, it } from "vitest";
import { formatCurrencyInput, normalizeCurrencyInput } from "./currency-amount-input";

describe("currency amount input", () => {
  it("normalizes grouping, decimal commas, and excess fractions", () => {
    expect(normalizeCurrencyInput("1,234.567", "USD")).toBe("1234.56");
    expect(normalizeCurrencyInput("1234,5", "EUR")).toBe("1234.5");
    expect(normalizeCurrencyInput("1,234", "CAD")).toBe("1234");
  });

  it("uses the currency's real fractional precision", () => {
    expect(normalizeCurrencyInput("1234.56", "JPY")).toBe("1234");
    expect(formatCurrencyInput("1234.5", "JPY")).toBe("1,234");
  });

  it("keeps editable decimals while typing and formats on blur", () => {
    expect(normalizeCurrencyInput("12.", "CAD")).toBe("12.");
    expect(formatCurrencyInput("12.", "CAD")).toBe("12.00");
    expect(formatCurrencyInput("1234567.8", "USD")).toBe("1,234,567.80");
  });
});
