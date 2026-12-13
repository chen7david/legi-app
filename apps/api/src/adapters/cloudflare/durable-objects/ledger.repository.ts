import type {
  AccountCreateInput,
  AccountUpdateInput,
  BudgetCreateInput,
  PersonCreateInput,
  RecurringPaymentCreateInput,
} from "@legi/shared";
import {
  LedgerRepositoryError,
  type Budget,
  type CreateTransactionRecord,
  type Dashboard,
  type LedgerAccount,
  type LedgerPerson,
  type LedgerRepository,
  type LedgerTransaction,
  type RecurringPayment,
} from "../../../ports/ledger.repository";

export class DurableObjectLedgerRepository implements LedgerRepository {
  private readonly namespace: DurableObjectNamespace;
  private readonly ledgerId: string;

  constructor(namespace: DurableObjectNamespace, ledgerId: string) {
    this.namespace = namespace;
    this.ledgerId = ledgerId;
  }

  listAccounts(): Promise<LedgerAccount[]> {
    return this.request("/accounts");
  }

  ensureCurrencyExchangeAccount(currency: string): Promise<{ id: string }> {
    return this.request("/exchange-account", "POST", { currency });
  }

  ensureCategoryAccount(type: "income" | "expense", name: string, currency: string): Promise<{ id: string }> {
    return this.request("/category-account", "POST", { type, name, currency });
  }

  createAccount(input: AccountCreateInput): Promise<{ id: string }> {
    return this.request("/accounts", "POST", input);
  }

  updateAccount(id: string, input: AccountUpdateInput): Promise<void> {
    return this.request(`/accounts/${encodeURIComponent(id)}`, "PATCH", input);
  }

  archiveAccount(id: string): Promise<void> {
    return this.request(`/accounts/${encodeURIComponent(id)}`, "DELETE");
  }

  listPeople(): Promise<LedgerPerson[]> {
    return this.request("/people");
  }

  createPerson(input: PersonCreateInput & { currency: string }): Promise<{
    id: string;
    receivableAccountId: string;
    payableAccountId: string;
  }> {
    return this.request("/people", "POST", input);
  }

  createTransaction(input: CreateTransactionRecord): Promise<{ id: string }> {
    return this.request("/transactions", "POST", {
      ...input,
      externalId: input.externalId ?? undefined,
    });
  }

  reverseTransaction(id: string, notes: string, actorId: string): Promise<{ id: string }> {
    return this.request(`/transactions/${encodeURIComponent(id)}/reverse`, "POST", { notes, actorId });
  }

  listTransactions(): Promise<LedgerTransaction[]> {
    return this.request("/transactions");
  }

  dashboard(): Promise<Dashboard> {
    return this.request("/dashboard");
  }

  listRecurringPayments(): Promise<RecurringPayment[]> {
    return this.request("/recurring-payments");
  }

  createRecurringPayment(input: RecurringPaymentCreateInput, actorId: string): Promise<{ id: string }> {
    return this.request("/recurring-payments", "POST", { ...input, actorId });
  }

  archiveRecurringPayment(id: string): Promise<void> {
    return this.request(`/recurring-payments/${encodeURIComponent(id)}`, "DELETE");
  }

  postRecurringPayment(id: string, actorId: string): Promise<{ id: string }> {
    return this.request(`/recurring-payments/${encodeURIComponent(id)}/post`, "POST", { actorId });
  }

  processDueRecurringPayments(asOf: string, actorId: string): Promise<{ postedCount: number }> {
    return this.request("/recurring-payments/process-due", "POST", { asOf, actorId });
  }

  listBudgets(asOf: string): Promise<Budget[]> {
    return this.request(`/budgets?asOf=${encodeURIComponent(asOf)}`);
  }

  createBudget(input: BudgetCreateInput, actorId: string): Promise<{ id: string }> {
    return this.request("/budgets", "POST", { ...input, actorId });
  }

  archiveBudget(id: string): Promise<void> {
    return this.request(`/budgets/${encodeURIComponent(id)}`, "DELETE");
  }

  private async request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    const stub = this.namespace.get(this.namespace.idFromName(this.ledgerId));
    const response = await stub.fetch(`http://ledger${path}`, {
      method,
      ...(body === undefined ? {} : {
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
      }),
    });
    const result = await response.json() as T | { error?: { code?: string; message?: string } };
    if (!response.ok) {
      const error = result as { error?: { code?: string; message?: string } };
      throw new LedgerRepositoryError(
        error.error?.code ?? "LEDGER_REQUEST_FAILED",
        error.error?.message ?? "Ledger request failed",
        response.status,
      );
    }
    return result as T;
  }
}
