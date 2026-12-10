import { describe, expect, it } from "vitest";
import {
  LedgerInvariantError,
  minorUnits,
  quickTransactionTemplate,
  validatePostings,
  reversedPostings,
} from "./index";

const currencies = new Map([
  ["expense", "CAD"],
  ["bank", "CAD"],
  ["income", "CAD"],
  ["receivable", "CAD"],
  ["payable", "CAD"],
  ["card", "CAD"],
]);

describe("ledger invariants", () => {
  it("rejects an unbalanced transaction", () => {
    expect(() => validatePostings([
      { accountId: "expense", currency: "CAD", amountMinor: minorUnits(100) },
    ], currencies)).toThrow(LedgerInvariantError);
  });

  it("rejects a posting that is not zero", () => {
    expect(() => validatePostings([
      { accountId: "expense", currency: "CAD", amountMinor: minorUnits(0) },
      { accountId: "bank", currency: "CAD", amountMinor: minorUnits(0) },
    ], currencies)).toThrow(LedgerInvariantError);
  });

  it("rejects a currency mismatch", () => {
    expect(() => validatePostings([
      { accountId: "expense", currency: "USD", amountMinor: minorUnits(100) },
      { accountId: "bank", currency: "USD", amountMinor: minorUnits(-100) },
    ], currencies)).toThrow(LedgerInvariantError);
  });

  it("rejects postings to unknown accounts", () => {
    expect(() => validatePostings([
      { accountId: "missing", currency: "CAD", amountMinor: minorUnits(100) },
      { accountId: "bank", currency: "CAD", amountMinor: minorUnits(-100) },
    ], currencies)).toThrow(LedgerInvariantError);
  });

  it("rejects unsafe integer amounts", () => {
    expect(() => validatePostings([
      { accountId: "expense", currency: "CAD", amountMinor: Number.MAX_SAFE_INTEGER + 1 as ReturnType<typeof minorUnits> },
      { accountId: "bank", currency: "CAD", amountMinor: -Number.MAX_SAFE_INTEGER - 1 as ReturnType<typeof minorUnits> },
    ], currencies)).toThrow(LedgerInvariantError);
  });
});

describe("quick transaction templates", () => {
  it("builds an expense with zero net postings", () => {
    const template = quickTransactionTemplate({
      kind: "expense",
      amountMinor: minorUnits(5000),
      currency: "CAD",
      expenseAccountId: "expense",
      fundingAccountId: "bank",
    });
    expect(template.totalMinor).toBe(0);
  });

  it("builds a repayment sent with liability and funding postings", () => {
    const template = quickTransactionTemplate({
      kind: "repayment_out",
      amountMinor: minorUnits(2500),
      currency: "CAD",
      payableAccountId: "payable",
      fromAccountId: "bank",
    });
    expect(template.postings.map((posting) => posting.amountMinor)).toEqual([2500, -2500]);
  });

  it("reversals negate every posting", () => {
    expect(reversedPostings([
      { accountId: "expense", currency: "CAD", amountMinor: minorUnits(100) },
      { accountId: "bank", currency: "CAD", amountMinor: minorUnits(-100) },
    ])).toEqual([
      { accountId: "expense", currency: "CAD", amountMinor: -100 },
      { accountId: "bank", currency: "CAD", amountMinor: 100 },
    ]);
  });
});
