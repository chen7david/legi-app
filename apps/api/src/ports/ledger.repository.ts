import type {
  AccountCreateInput,
  AccountUpdateInput,
  BudgetCreateInput,
  PersonCreateInput,
  RecurringCadence,
  RecurringPaymentCreateInput,
} from "@legi/shared";
import type { Posting, RecurringOccurrence } from "@legi/domain";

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
  externalId: string | null;
  notes: string | null;
  createdAt: string;
  dueOn: string | null;
  loanInterestBps: number | null;
  loanFeeMinor: number | null;
  reversesTransactionId: string | null;
  reversedByTransactionId: string | null;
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
  dueOn?: string;
  loanInterestBps?: number;
  loanFeeMinor?: number;
  reversesTransactionId?: string;
  createdBy: string;
};

export type Dashboard = {
  accounts: LedgerAccount[];
  people: Array<Pick<LedgerPerson, "id" | "displayName" | "currency" | "owedToYouMinor" | "youOweMinor">>;
  transactions: LedgerTransaction[];
};

export type RecurringPayment = {
  id: string;
  description: string;
  amountMinor: number;
  currency: string;
  cadence: RecurringCadence;
  nextDueOn: string;
  endOn: string | null;
  anchorDay: number;
  categoryAccountId: string;
  categoryName: string;
  fundingAccountId: string;
  fundingName: string;
  autoPost: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Budget = {
  id: string;
  categoryAccountId: string;
  categoryName: string;
  amountMinor: number;
  currency: string;
  startsOn: string;
  endsOn: string | null;
  periodStart: string;
  periodEnd: string;
  spentMinor: number;
  remainingMinor: number;
  archivedAt: string | null;
};

export type PlanningSnapshot = {
  asOf: string;
  horizonEnd: string;
  recurringPayments: RecurringPayment[];
  upcomingPayments: RecurringOccurrence[];
  budgets: Budget[];
  forecastByCurrency: Record<string, number>;
};

export interface LedgerRepository {
  listAccounts(): Promise<LedgerAccount[]>;
  ensureCurrencyExchangeAccount(currency: string): Promise<{ id: string }>;
  ensureCategoryAccount(type: "income" | "expense", name: string, currency: string): Promise<{ id: string }>;
  createAccount(input: AccountCreateInput): Promise<{ id: string }>;
  updateAccount(id: string, input: AccountUpdateInput): Promise<void>;
  archiveAccount(id: string): Promise<void>;
  listPeople(): Promise<LedgerPerson[]>;
  createPerson(input: PersonCreateInput & { currency: string }): Promise<{
    id: string;
    receivableAccountId: string;
    payableAccountId: string;
  }>;
  createTransaction(input: CreateTransactionRecord): Promise<{ id: string }>;
  reverseTransaction(id: string, notes: string, actorId: string): Promise<{ id: string }>;
  listTransactions(): Promise<LedgerTransaction[]>;
  dashboard(): Promise<Dashboard>;
  listRecurringPayments(): Promise<RecurringPayment[]>;
  createRecurringPayment(input: RecurringPaymentCreateInput, actorId: string): Promise<{ id: string }>;
  archiveRecurringPayment(id: string): Promise<void>;
  postRecurringPayment(id: string, actorId: string): Promise<{ id: string }>;
  processDueRecurringPayments(asOf: string, actorId: string): Promise<{ postedCount: number }>;
  listBudgets(asOf: string): Promise<Budget[]>;
  createBudget(input: BudgetCreateInput, actorId: string): Promise<{ id: string }>;
  archiveBudget(id: string): Promise<void>;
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
