import type { AccountCreateInput, PersonCreateInput } from "@legi/shared";
import type { Posting } from "@legi/domain";

export type AccountType = AccountCreateInput["type"];

export type LedgerAccount = {
  id: string;
  parentId: string | null;
  name: string;
  type: AccountType;
  currency: string;
  personId: string | null;
  isSystem: boolean;
  archivedAt: string | null;
  balanceMinor: number;
};

export type LedgerPerson = {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  archivedAt: string | null;
  currency: string;
  receivableAccountId: string;
  payableAccountId: string;
  owedToYouMinor: number;
  youOweMinor: number;
};

export type LedgerTransaction = {
  id: string;
  occurredOn: string;
  description: string;
  kind: string;
  status: "posted";
  source: string;
  createdAt: string;
  postings: Posting[];
};

export type CreateTransactionRecord = {
  occurredOn: string;
  description: string;
  kind: string;
  postings: Posting[];
  source: "manual" | "import" | "api" | "recurring";
  externalId: string | null;
  notes?: string;
  createdBy: string;
};

export type Dashboard = {
  accounts: LedgerAccount[];
  people: Array<Pick<LedgerPerson, "id" | "displayName" | "currency" | "owedToYouMinor" | "youOweMinor">>;
  transactions: LedgerTransaction[];
};

export interface LedgerRepository {
  listAccounts(): Promise<LedgerAccount[]>;
  ensureCurrencyExchangeAccount(currency: string): Promise<{ id: string }>;
  createAccount(input: AccountCreateInput): Promise<{ id: string }>;
  listPeople(): Promise<LedgerPerson[]>;
  createPerson(input: PersonCreateInput & { currency: string }): Promise<{
    id: string;
    receivableAccountId: string;
    payableAccountId: string;
  }>;
  createTransaction(input: CreateTransactionRecord): Promise<{ id: string }>;
  listTransactions(): Promise<LedgerTransaction[]>;
  dashboard(): Promise<Dashboard>;
}

export class LedgerRepositoryError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(
    code: string,
    message: string,
    status = 400,
  ) {
    super(message);
    this.code = code;
    this.status = status;
    this.name = "LedgerRepositoryError";
  }
}

export class DurableObjectLedgerRepository implements LedgerRepository {
  private readonly namespace: DurableObjectNamespace;
  private readonly ledgerId: string;

  constructor(
    namespace: DurableObjectNamespace,
    ledgerId: string,
  ) {
    this.namespace = namespace;
    this.ledgerId = ledgerId;
  }

  listAccounts(): Promise<LedgerAccount[]> {
    return this.request("/accounts");
  }

  ensureCurrencyExchangeAccount(currency: string): Promise<{ id: string }> {
    return this.request("/exchange-account", "POST", { currency });
  }

  createAccount(input: AccountCreateInput): Promise<{ id: string }> {
    return this.request("/accounts", "POST", input);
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

  listTransactions(): Promise<LedgerTransaction[]> {
    return this.request("/transactions");
  }

  dashboard(): Promise<Dashboard> {
    return this.request("/dashboard");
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
