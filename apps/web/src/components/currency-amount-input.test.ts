import { describe, expect, it } from "vitest";
import {
  caretForEditableCharacter,
  countEditableCharacters,
  formatCurrencyInput,
  formatCurrencyInputWhileTyping,
  normalizeCurrencyInput,
} from "./currency-amount-input";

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

  it("adds thousands separators live without padding decimals", () => {
    expect(formatCurrencyInputWhileTyping("1234", "USD")).toBe("1,234");
    expect(formatCurrencyInputWhileTyping("1234567.8", "USD")).toBe("1,234,567.8");
    expect(formatCurrencyInputWhileTyping("1234.", "CAD")).toBe("1,234.");
  });

  it("maps the caret through inserted grouping separators", () => {
    const formatted = formatCurrencyInputWhileTyping("12234", "USD");
    const editableCaret = countEditableCharacters("1223");
    expect(formatted).toBe("12,234");
    expect(caretForEditableCharacter(formatted, editableCaret)).toBe(5);
    expect(caretForEditableCharacter("1,234", 4)).toBe(5);
    expect(caretForEditableCharacter(formatted, 5)).toBe(6);
  });
});
