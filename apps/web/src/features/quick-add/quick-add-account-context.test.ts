import { describe, expect, it } from "vitest";
import type { Account, Person } from "../../app/api";
import {
  filterPeopleForAccountContext,
  quickKindAccountRole,
  resolveQuickAccountContext,
} from "./quick-add-account-context";

const account = (id: string, currency = "USD", type = "asset"): Account => ({
  id,
  parentId: "assets",
  name: id,
  type,
  currency,
  personId: null,
  isSystem: false,
  archivedAt: null,
  balanceMinor: 0,
});

const person = (id: string, currency: string): Person => ({
  id,
  displayName: id,
  currency,
  receivableAccountId: `${id}-receivable`,
  payableAccountId: `${id}-payable`,
  owedToYouMinor: 0,
  youOweMinor: 0,
});

describe("quick-add account context", () => {
  const checking = account("checking");
  const savings = account("savings");
  const card = account("card", "USD", "liability");

  it("maps account direction by transaction kind", () => {
    expect(quickKindAccountRole("expense")).toBe("source");
    expect(quickKindAccountRole("income")).toBe("destination");
    expect(quickKindAccountRole("lend")).toBe("source");
    expect(quickKindAccountRole("borrow")).toBe("destination");
  });

  it("keeps the originating account as the source and chooses another transfer destination", () => {
    expect(resolveQuickAccountContext({
      kind: "transfer",
      contextAccount: checking,
      currentDestinationId: "",
      fundingAccounts: [checking, savings],
      assetAccounts: [checking, savings],
      personAssetAccounts: [checking, savings],
    })).toEqual({
      fromAccountId: "checking",
      toAccountId: "savings",
      contextApplied: true,
    });
  });

  it("clears the transfer destination when only one compatible account exists", () => {
    expect(resolveQuickAccountContext({
      kind: "transfer",
      contextAccount: checking,
      currentDestinationId: "checking",
      fundingAccounts: [checking],
      assetAccounts: [checking],
      personAssetAccounts: [checking],
    }).toAccountId).toBe("");
  });

  it("keeps the originating account as the destination for income and borrowing", () => {
    const common = {
      contextAccount: checking,
      currentDestinationId: "",
      fundingAccounts: [checking],
      assetAccounts: [checking],
      personAssetAccounts: [checking],
    };
    expect(resolveQuickAccountContext({ ...common, kind: "income" }).toAccountId).toBe("checking");
    expect(resolveQuickAccountContext({ ...common, kind: "borrow" }).toAccountId).toBe("checking");
  });

  it("does not force an incompatible liability into an income entry", () => {
    expect(resolveQuickAccountContext({
      kind: "income",
      contextAccount: card,
      currentDestinationId: "",
      fundingAccounts: [card, checking],
      assetAccounts: [checking],
      personAssetAccounts: [checking],
    }).contextApplied).toBe(false);
  });

  it("filters people to the account currency", () => {
    expect(filterPeopleForAccountContext([person("usd", "USD"), person("cad", "CAD")], checking))
      .toHaveLength(1);
  });
});
