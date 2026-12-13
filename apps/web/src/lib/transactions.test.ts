import { describe, expect, it } from "vitest";
import type { Account, Transaction } from "../app/api";
import { transactionFlowLabel } from "./transactions";

const accounts: Account[] = [
  { id: "checking", parentId: "assets", name: "Scotia Checking", type: "asset", currency: "CAD", personId: null, isSystem: false, archivedAt: null, balanceMinor: 882_014 },
  { id: "savings", parentId: "assets", name: "Savings", type: "asset", currency: "CAD", personId: null, isSystem: false, archivedAt: null, balanceMinor: 0 },
];

const transaction = (kind: string): Transaction => ({
  id: "transaction",
  occurredOn: "2026-12-12",
  description: "Move money",
  kind,
  status: "posted",
  externalId: null,
  notes: null,
  dueOn: null,
  loanInterestBps: null,
  loanFeeMinor: null,
  reversesTransactionId: null,
  reversedByTransactionId: null,
  postings: [
    { accountId: "savings", amountMinor: 20_000, currency: "CAD" },
    { accountId: "checking", amountMinor: -20_000, currency: "CAD" },
  ],
});

describe("transaction flow labels", () => {
  it("shows both accounts for transfers", () => {
    expect(transactionFlowLabel(transaction("transfer"), accounts)).toBe("From Scotia Checking to Savings");
  });
});
