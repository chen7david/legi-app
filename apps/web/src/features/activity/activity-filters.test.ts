import { describe, expect, it } from "vitest";
import type { Transaction } from "../../app/api";
import {
  EMPTY_ACTIVITY_FILTERS,
  filterActivityTransactions,
  parseActivityFilters,
  serializeActivityFilters,
} from "./activity-filters";

const transaction = (overrides: Partial<Transaction>): Transaction => ({
  id: "tx",
  occurredOn: "2026-12-10",
  description: "Rent payment",
  kind: "expense",
  status: "posted",
  externalId: null,
  notes: "Monthly housing cost",
  dueOn: null,
  loanInterestBps: null,
  loanFeeMinor: null,
  reversesTransactionId: null,
  reversedByTransactionId: null,
  postings: [{ accountId: "checking", amountMinor: -200_000, currency: "CAD" }],
  ...overrides,
});

describe("activity URL filters", () => {
  it("round-trips a canonical filtered link", () => {
    const search = "?status=active&to=2026-12-31&from=2026-12-01&account=checking&kind=expense&q=rent";
    const filters = parseActivityFilters(search);
    expect(serializeActivityFilters(filters)).toBe(
      "?q=rent&kind=expense&account=checking&from=2026-12-01&to=2026-12-31&status=active",
    );
  });

  it("filters by type, account, dates, status, and search text", () => {
    const transactions = [
      transaction({ id: "match" }),
      transaction({ id: "wrong-kind", kind: "income" }),
      transaction({ id: "wrong-account", postings: [{ accountId: "savings", amountMinor: -100, currency: "CAD" }] }),
      transaction({ id: "wrong-date", occurredOn: "2026-11-30" }),
      transaction({ id: "reversed", reversedByTransactionId: "reversal" }),
    ];
    const result = filterActivityTransactions(transactions, {
      ...EMPTY_ACTIVITY_FILTERS,
      q: "housing",
      kind: "expense",
      account: "checking",
      from: "2026-12-01",
      to: "2026-12-31",
      status: "active",
    });
    expect(result.map((item) => item.id)).toEqual(["match"]);
  });

  it("ignores invalid URL dates", () => {
    expect(parseActivityFilters("?from=tomorrow").from).toBe("");
  });
});
