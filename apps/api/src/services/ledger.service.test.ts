import { describe, expect, it } from "vitest";
import { createLedgerService } from "./ledger.service";
import type { Budget, LedgerAccount, LedgerRepository, RecurringPayment } from "../ports/ledger.repository";

function makeRepository(): LedgerRepository & {
  created: Array<{
    kind: string;
    postings: Array<{ accountId: string; amountMinor: number }>;
    dueOn?: string;
    loanInterestBps?: number;
    loanFeeMinor?: number;
  }>;
  accountActions: string[];
} {
  const created: Array<{
    kind: string;
    postings: Array<{ accountId: string; amountMinor: number }>;
    dueOn?: string;
    loanInterestBps?: number;
    loanFeeMinor?: number;
  }> = [];
  const accountActions: string[] = [];
  const accounts: LedgerAccount[] = [
    { id: "bank", name: "Chequing", type: "asset", currency: "CAD", archivedAt: null, parentId: null, personId: null, isSystem: false, balanceMinor: 0 },
    { id: "usd-bank", name: "US Savings", type: "asset", currency: "USD", archivedAt: null, parentId: null, personId: null, isSystem: false, balanceMinor: 0 },
    { id: "eur-bank", name: "Euro Savings", type: "asset", currency: "EUR", archivedAt: null, parentId: null, personId: null, isSystem: false, balanceMinor: 0 },
    { id: "card", name: "Credit Card", type: "liability", currency: "CAD", archivedAt: null, parentId: null, personId: null, isSystem: true, balanceMinor: 0 },
    { id: "expense", name: "Groceries", type: "expense", currency: "CAD", archivedAt: null, parentId: null, personId: null, isSystem: true, balanceMinor: 0 },
    { id: "income", name: "Salary", type: "income", currency: "CAD", archivedAt: null, parentId: null, personId: null, isSystem: true, balanceMinor: 0 },
    { id: "receivable", name: "Receivable", type: "asset", currency: "CAD", archivedAt: null, parentId: null, personId: "person", isSystem: false, balanceMinor: 0 },
    { id: "payable", name: "Payable", type: "liability", currency: "CAD", archivedAt: null, parentId: null, personId: "person", isSystem: false, balanceMinor: 0 },
  ];
  return {
    created,
    accountActions,
    async listAccounts() { return accounts; },
    async ensureCurrencyExchangeAccount(currency) { return { id: `${currency.toLowerCase()}-exchange` }; },
    async ensureCategoryAccount(type, _name, currency) { return { id: `${currency.toLowerCase()}-${type}` }; },
    async createAccount() { return { id: "account" }; },
    async updateAccount(id, input) {
      accountActions.push(`update:${id}:${input.name ?? "unchanged"}:${input.currency ?? "unchanged"}`);
    },
    async archiveAccount(id) { accountActions.push(`archive:${id}`); },
    async listPeople() { return []; },
    async createPerson() { return { id: "person", receivableAccountId: "receivable", payableAccountId: "payable" }; },
    async createTransaction(input) {
      created.push({
        kind: input.kind,
        postings: input.postings,
        ...(input.dueOn === undefined ? {} : { dueOn: input.dueOn }),
        ...(input.loanInterestBps === undefined ? {} : { loanInterestBps: input.loanInterestBps }),
        ...(input.loanFeeMinor === undefined ? {} : { loanFeeMinor: input.loanFeeMinor }),
      });
      return { id: "transaction" };
    },
    async reverseTransaction() { return { id: "reversal" }; },
    async listTransactions() { return []; },
    async dashboard() {
      return { accounts: [], people: [], transactions: [] };
    },
    async listRecurringPayments() { return []; },
    async createRecurringPayment() { return { id: "recurring" }; },
    async archiveRecurringPayment() {},
    async postRecurringPayment() { return { id: "transaction" }; },
    async processDueRecurringPayments() { return { postedCount: 0 }; },
    async listBudgets() { return []; },
    async createBudget() { return { id: "budget" }; },
    async archiveBudget() {},
  };
}

describe("LedgerService quick transactions", () => {
  it.each([
    ["expense", { expenseAccountId: "expense", fromAccountId: "bank" }, [100, -100]],
    ["income", { incomeAccountId: "income", toAccountId: "bank" }, [100, -100]],
    ["transfer", { fromAccountId: "bank", toAccountId: "card" }, [100, -100]],
    ["lend", { fromAccountId: "bank", receivableAccountId: "receivable" }, [100, -100]],
    ["borrow", { toAccountId: "bank", payableAccountId: "payable" }, [100, -100]],
    ["repayment_in", { toAccountId: "bank", receivableAccountId: "receivable" }, [100, -100]],
    ["repayment_out", { fromAccountId: "bank", payableAccountId: "payable" }, [100, -100]],
    ["card_payment", { fromAccountId: "bank", cardAccountId: "card" }, [100, -100]],
  ] as const)("posts balanced %s entries", async (kind, accounts, expectedAmounts) => {
    const repository = makeRepository();
    const service = createLedgerService(repository);

    await service.createQuickTransaction({
      kind,
      occurredOn: "2026-12-10",
      description: "Test entry",
      amountMinor: 100,
      currency: "CAD",
      ...accounts,
    }, "test-user");

    const transaction = repository.created[0];
    expect(transaction?.kind).toBe(kind);
    expect(transaction?.postings.map(({ amountMinor }) => amountMinor)).toEqual(expectedAmounts);
    expect(transaction?.postings.reduce((sum, posting) => sum + posting.amountMinor, 0)).toBe(0);
  });

  it("uses the external id for idempotent API retries", async () => {
    const repository = makeRepository();
    const service = createLedgerService(repository);

    await service.createQuickTransaction({
      kind: "expense",
      occurredOn: "2026-12-10",
      description: "Groceries",
      amountMinor: 500,
      currency: "CAD",
      expenseAccountId: "expense",
      fromAccountId: "bank",
      externalId: "request-123",
    }, "test-user");

    expect(repository.created).toHaveLength(1);
  });

  it("records both native amounts for a cross-currency transfer", async () => {
    const repository = makeRepository();
    const service = createLedgerService(repository);

    await service.createQuickTransaction({
      kind: "transfer",
      occurredOn: "2026-12-12",
      description: "Move to USD savings",
      amountMinor: 10_000,
      destinationAmountMinor: 6_970,
      currency: "CAD",
      fromAccountId: "bank",
      toAccountId: "usd-bank",
    }, "test-user");

    expect(repository.created[0]?.postings).toEqual([
      { accountId: "bank", amountMinor: -10_000, currency: "CAD" },
      { accountId: "cad-exchange", amountMinor: 10_000, currency: "CAD" },
      { accountId: "usd-exchange", amountMinor: -6_970, currency: "USD" },
      { accountId: "usd-bank", amountMinor: 6_970, currency: "USD" },
    ]);
  });

  it("creates a matching income category for a new deposit currency", async () => {
    const repository = makeRepository();
    const service = createLedgerService(repository);

    await service.createQuickTransaction({
      kind: "income",
      occurredOn: "2026-12-12",
      description: "Client payment",
      amountMinor: 100,
      currency: "EUR",
      toAccountId: "eur-bank",
    }, "test-user");

    expect(repository.created[0]?.postings).toEqual([
      { accountId: "eur-bank", amountMinor: 100, currency: "EUR" },
      { accountId: "eur-income", amountMinor: -100, currency: "EUR" },
    ]);
  });

  it("builds a 30-day forecast from recurring native amounts", async () => {
    const repository = makeRepository();
    const recurring: RecurringPayment[] = [{
      id: "rent",
      description: "Rent",
      amountMinor: 200_000,
      currency: "CAD",
      cadence: "monthly",
      nextDueOn: "2027-01-31",
      endOn: null,
      anchorDay: 31,
      categoryAccountId: "housing",
      categoryName: "Housing",
      fundingAccountId: "bank",
      fundingName: "Chequing",
      autoPost: false,
      archivedAt: null,
      createdAt: "2027-01-01T00:00:00.000Z",
      updatedAt: "2027-01-01T00:00:00.000Z",
    }];
    const budgets: Budget[] = [{
      id: "groceries",
      categoryAccountId: "expense",
      categoryName: "Groceries",
      amountMinor: 50_000,
      currency: "CAD",
      startsOn: "2027-01-01",
      endsOn: null,
      periodStart: "2027-02-01",
      periodEnd: "2027-02-28",
      spentMinor: 12_500,
      remainingMinor: 37_500,
      archivedAt: null,
    }];
    repository.listRecurringPayments = async () => recurring;
    repository.listBudgets = async () => budgets;
    const service = createLedgerService(repository);

    const planning = await service.planning("2027-01-31");

    expect(planning.horizonEnd).toBe("2027-03-02");
    expect(planning.upcomingPayments.map(({ dueOn }) => dueOn)).toEqual(["2027-01-31", "2027-02-28"]);
    expect(planning.forecastByCurrency).toEqual({ CAD: 400_000 });
    expect(planning.budgets[0]?.remainingMinor).toBe(37_500);
  });

  it("normalizes account names and delegates safe account removal", async () => {
    const repository = makeRepository();
    const service = createLedgerService(repository);

    await service.updateAccount("bank", { name: "  Main chequing  ", currency: "usd" });
    await service.archiveAccount("bank");

    expect(repository.accountActions).toEqual([
      "update:bank:Main chequing:USD",
      "archive:bank",
    ]);
  });

  it("stores agreed loan return and interest terms", async () => {
    const repository = makeRepository();
    const service = createLedgerService(repository);

    await service.createQuickTransaction({
      kind: "lend",
      occurredOn: "2027-01-01",
      description: "Loan to Alex",
      amountMinor: 10_000,
      currency: "CAD",
      fromAccountId: "bank",
      receivableAccountId: "receivable",
      personId: "person",
      dueOn: "2027-04-01",
      loanInterestBps: 500,
    }, "test-user");

    expect(repository.created[0]?.dueOn).toBe("2027-04-01");
    expect(repository.created[0]?.loanInterestBps).toBe(500);
  });

  it("records forgiven debt against the person and a dedicated category", async () => {
    const repository = makeRepository();
    const service = createLedgerService(repository);

    await service.createQuickTransaction({
      kind: "debt_forgiveness",
      occurredOn: "2027-01-01",
      description: "Forgave balance",
      amountMinor: 2_500,
      currency: "CAD",
      personId: "person",
      receivableAccountId: "receivable",
      payableAccountId: "payable",
      forgivenessDirection: "owed_to_me",
    }, "test-user");

    expect(repository.created[0]?.postings).toEqual([
      { accountId: "cad-expense", amountMinor: 2_500, currency: "CAD" },
      { accountId: "receivable", amountMinor: -2_500, currency: "CAD" },
    ]);
  });
});
