import type {
  AccountCreateInput,
  AccountUpdateInput,
  BudgetCreateInput,
  PersonCreateInput,
  QuickTransactionInput,
  RecurringCadence,
  RecurringPaymentCreateInput,
} from "@legi/shared";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    const body = await response.json() as { error?: { message?: string } };
    throw new Error(body.error?.message ?? "Request failed");
  }
  return response.json() as Promise<T>;
}

export type Dashboard = {
  accounts: Account[];
  people: Array<{ id: string; displayName: string; currency: string; owedToYouMinor: number; youOweMinor: number }>;
  transactions: Transaction[];
};

export type Account = {
  id: string;
  parentId: string | null;
  name: string;
  type: string;
  currency: string;
  personId: string | null;
  isSystem: boolean;
  archivedAt: string | null;
  balanceMinor: number;
};

export type Person = {
  id: string;
  displayName: string;
  currency: string;
  receivableAccountId: string;
  payableAccountId: string;
  owedToYouMinor: number;
  youOweMinor: number;
};

export type TransactionPosting = {
  accountId: string;
  amountMinor: number;
  currency: string;
  memo?: string;
};

export type Transaction = {
  id: string;
  occurredOn: string;
  description: string;
  kind: string;
  status: string;
  source?: string;
  externalId?: string | null;
  notes?: string | null;
  createdAt?: string;
  dueOn: string | null;
  loanInterestBps: number | null;
  loanFeeMinor: number | null;
  reversesTransactionId: string | null;
  reversedByTransactionId: string | null;
  postings: TransactionPosting[];
};

export type Me = {
  user: { id: string; name: string; email: string };
  isAdmin: boolean;
  ledgers: Array<{
    tenantId: string;
    tenantName: string;
    role: "owner" | "editor" | "viewer";
    ledgerId: string;
    ledgerName: string;
    reportingCurrency: string;
    timezone: string;
  }>;
};

export type AdminPeriod = "week" | "month" | "year";

export type AdminDashboard = {
  period: AdminPeriod;
  generatedAt: string;
  totalUsers: number;
  activeUsers: number;
  totalInvitations: number;
  activeInvitations: number;
  ledgers: number;
  newUsers: Record<AdminPeriod, number>;
  invitations: Record<AdminPeriod, number>;
  acceptedInvitations: Record<AdminPeriod, number>;
  series: Array<{
    key: string;
    label: string;
    users: number;
    invitations: number;
  }>;
};

export type RecurringPayment = {
  id: string;
  description: string;
  amountMinor: number;
  currency: string;
  cadence: RecurringCadence;
  nextDueOn: string;
  endOn: string | null;
  categoryAccountId: string;
  categoryName: string;
  fundingAccountId: string;
  fundingName: string;
  autoPost: boolean;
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
};

export type PlanningSnapshot = {
  asOf: string;
  horizonEnd: string;
  recurringPayments: RecurringPayment[];
  upcomingPayments: Array<{
    dueOn: string;
    description: string;
    amountMinor: number;
    currency: string;
    categoryAccountId: string;
    categoryName: string;
    recurrenceId: string;
    autoPost: boolean;
  }>;
  budgets: Budget[];
  forecastByCurrency: Record<string, number>;
};

export const api = {
  me: () => request<Me>("/api/me"),
  adminDashboard: (period: AdminPeriod) => request<AdminDashboard>(`/api/admin/dashboard?period=${period}`),
  authProviders: () => request<{ google: boolean }>("/api/auth/providers"),
  fxRates: (base: string) => request<import("../lib/currency").FxRateSnapshot>(`/api/fx/rates?base=${encodeURIComponent(base)}`),
  dashboard: (ledgerId: string) => request<Dashboard>(`/api/ledgers/${ledgerId}/dashboard`),
  accounts: (ledgerId: string) => request<Account[]>(`/api/ledgers/${ledgerId}/accounts`),
  createAccount: (ledgerId: string, input: AccountCreateInput) => request<{ id: string }>(`/api/ledgers/${ledgerId}/accounts`, {
    method: "POST",
    body: JSON.stringify(input),
  }),
  updateAccount: (ledgerId: string, id: string, input: AccountUpdateInput) =>
    request<{ ok: true }>(`/api/ledgers/${ledgerId}/accounts/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  archiveAccount: (ledgerId: string, id: string) =>
    request<{ ok: true }>(`/api/ledgers/${ledgerId}/accounts/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  people: (ledgerId: string) => request<Person[]>(`/api/ledgers/${ledgerId}/people`),
  createPerson: (ledgerId: string, input: PersonCreateInput) => request<{ id: string }>(`/api/ledgers/${ledgerId}/people`, {
    method: "POST",
    body: JSON.stringify(input),
  }),
  quickTransaction: (ledgerId: string, input: QuickTransactionInput) => request<{ id: string }>(`/api/ledgers/${ledgerId}/transactions/quick`, {
    method: "POST",
    body: JSON.stringify(input),
  }),
  transactions: (ledgerId: string) => request<Transaction[]>(`/api/ledgers/${ledgerId}/transactions`),
  reverseTransaction: (ledgerId: string, id: string, notes: string) =>
    request<{ id: string }>(`/api/ledgers/${ledgerId}/transactions/${encodeURIComponent(id)}/reverse`, {
      method: "POST",
      body: JSON.stringify({ notes }),
    }),
  planning: (ledgerId: string, asOf: string) =>
    request<PlanningSnapshot>(`/api/ledgers/${ledgerId}/planning?asOf=${encodeURIComponent(asOf)}`),
  createRecurringPayment: (ledgerId: string, input: RecurringPaymentCreateInput) =>
    request<{ id: string }>(`/api/ledgers/${ledgerId}/recurring-payments`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  postRecurringPayment: (ledgerId: string, id: string) =>
    request<{ id: string }>(`/api/ledgers/${ledgerId}/recurring-payments/${encodeURIComponent(id)}/post`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  archiveRecurringPayment: (ledgerId: string, id: string) =>
    request<{ ok: true }>(`/api/ledgers/${ledgerId}/recurring-payments/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  createBudget: (ledgerId: string, input: BudgetCreateInput) =>
    request<{ id: string }>(`/api/ledgers/${ledgerId}/budgets`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  archiveBudget: (ledgerId: string, id: string) =>
    request<{ ok: true }>(`/api/ledgers/${ledgerId}/budgets/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};
