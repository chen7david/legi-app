import { describe, expect, it, vi } from "vitest";
import { minorUnits } from "@legi/domain";
import { DurableObjectLedgerRepository } from "./ledger.repository";

describe("DurableObjectLedgerRepository", () => {
  it("sends JSON ledger writes in a form the Durable Object route accepts", async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ id: "transaction-1" }), {
      headers: { "Content-Type": "application/json" },
    }));
    const namespace = {
      idFromName: vi.fn(() => "ledger-object-id"),
      get: vi.fn(() => ({ fetch })),
    } as unknown as DurableObjectNamespace;
    const repository = new DurableObjectLedgerRepository(namespace, "ledger-1");

    await repository.createTransaction({
      occurredOn: "2026-12-11",
      description: "Groceries",
      kind: "expense",
      postings: [
        { accountId: "expense", amountMinor: minorUnits(500), currency: "CAD" },
        { accountId: "bank", amountMinor: minorUnits(-500), currency: "CAD" },
      ],
      source: "manual",
      externalId: null,
      createdBy: "user-1",
    });

    const init = fetch.mock.calls[0]?.[1] as RequestInit;
    const headers = new Headers(init.headers);
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(body).not.toHaveProperty("externalId");
  });
});
