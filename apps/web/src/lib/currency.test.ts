import { describe, expect, it } from "vitest";
import {
  accountNetWorth,
  aggregateCurrencies,
  convertMinor,
  currencyDigits,
  currencyFlag,
  currencyOptions,
  currencySymbol,
  exchangeRate,
  formatMoney,
  majorToMinor,
  transactionDisplayAmount,
} from "./currency";
import type { Account, Transaction } from "../app/api";

const accounts: Account[] = [
  {
    id: "cad",
    parentId: "assets",
    name: "Chequing",
    type: "asset",
    currency: "CAD",
    personId: null,
    isSystem: false,
    archivedAt: null,
    balanceMinor: 100_000,
  },
  {
    id: "usd",
    parentId: "assets",
    name: "US Savings",
    type: "asset",
    currency: "USD",
    personId: null,
    isSystem: false,
    archivedAt: null,
    balanceMinor: 10_000,
  },
  {
    id: "card",
    parentId: "liabilities",
    name: "Credit Card",
    type: "liability",
    currency: "CAD",
    personId: null,
    isSystem: false,
    archivedAt: null,
    balanceMinor: 20_000,
  },
];

describe("currency display conversion", () => {
  it("derives flags without formatting every currency option", () => {
    expect(currencyFlag("USD")).toBe("🇺🇸");
    expect(currencyFlag("AED")).toBe("🇦🇪");
    expect(currencyFlag("XDR")).toBe("🌐");
    expect(currencyOptions().every((option) => !option.label.includes("1,234"))).toBe(true);
  });

  it("converts foreign minor units into the display currency without mutating native amounts", () => {
    const converted = convertMinor(10_000, "USD", "CAD", { USD: 0.7 });
    expect(converted).toBe(14_286);
    expect(convertMinor(10_000, "CAD", "USD", { USD: 0.7 }, "CAD")).toBe(7_000);
    expect(accounts[1]?.balanceMinor).toBe(10_000);
  });

  it("supports currencies with different minor-unit precision", () => {
    expect(currencyDigits("JPY")).toBe(0);
    expect(currencyDigits("CAD")).toBe(2);
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("JPY")).toBe("¥");
    expect(convertMinor(1_000, "JPY", "CAD", { JPY: 100 })).toBe(1000);
    expect(majorToMinor(12.34, "CAD")).toBe(1234);
    expect(majorToMinor(1_000, "JPY")).toBe(1000);
  });

  it("returns null rather than inventing a rate", () => {
    expect(convertMinor(10_000, "USD", "CAD", {})).toBeNull();
    expect(exchangeRate("USD", "CAD", {})).toBeNull();
  });

  it("sums account balances per native currency before converting", () => {
    const total = accountNetWorth(accounts, "CAD", { USD: 0.7 });
    expect(total.amountMinor).toBe(94_286);
    expect(total.complete).toBe(true);
    expect(total.nativeTotals).toEqual([
      { currency: "CAD", amountMinor: 80_000 },
      { currency: "USD", amountMinor: 10_000 },
    ]);
  });

  it("keeps an incomplete total native when a rate is unavailable", () => {
    const total = aggregateCurrencies([
      { amountMinor: 100, currency: "CAD" },
      { amountMinor: 100, currency: "USD" },
    ], "CAD", {});
    expect(total.amountMinor).toBeNull();
    expect(total.complete).toBe(false);
  });

  it("formats currency codes and derives transfer amounts from balanced postings", () => {
    expect(formatMoney(123_456, "CAD")).toContain("1,234.56");
    const transaction: Transaction = {
      id: "exchange",
      occurredOn: "2026-12-12",
      description: "Currency exchange",
      kind: "exchange",
      status: "posted",
      externalId: null,
      notes: null,
      dueOn: null,
      loanInterestBps: null,
      loanFeeMinor: null,
      reversesTransactionId: null,
      reversedByTransactionId: null,
      postings: [
        { accountId: "usd", amountMinor: -10_000, currency: "USD" },
        { accountId: "cad", amountMinor: 14_286, currency: "CAD" },
      ],
    };
    expect(transactionDisplayAmount(transaction)).toEqual({
      amountMinor: 10_000,
      currency: "USD",
      destinationAmountMinor: 14_286,
      destinationCurrency: "CAD",
    });
  });
});
