import { describe, expect, it } from "vitest";
import { quickTransactionSchema } from "./contracts";

describe("quick transaction contracts", () => {
  it("accepts debt forgiveness with a person and direction", () => {
    const result = quickTransactionSchema.safeParse({
      kind: "debt_forgiveness",
      occurredOn: "2026-12-13",
      description: "Forgave balance",
      amountMinor: 6000,
      currency: "CAD",
      personId: "person",
      receivableAccountId: "receivable",
      payableAccountId: "payable",
      forgivenessDirection: "owed_to_me",
    });
    expect(result.success).toBe(true);
  });
});
