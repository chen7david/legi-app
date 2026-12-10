import type { QuickTransactionInput, AccountCreateInput, PersonCreateInput } from "@legi/shared";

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
  netWorthMinor: number;
  accounts: Account[];
  people: Array<{ id: string; displayName: string; owedToYouMinor: number; youOweMinor: number }>;
  transactions: Array<{ id: string; occurredOn: string; description: string; kind: string }>;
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
  receivableAccountId: string;
  payableAccountId: string;
  owedToYouMinor: number;
  youOweMinor: number;
};

export type Me = {
  user: { id: string; name: string; email: string };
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

export const api = {
  me: () => request<Me>("/api/me"),
  authProviders: () => request<{ google: boolean }>("/api/auth/providers"),
  dashboard: (ledgerId: string) => request<Dashboard>(`/api/ledgers/${ledgerId}/dashboard`),
  accounts: (ledgerId: string) => request<Account[]>(`/api/ledgers/${ledgerId}/accounts`),
  createAccount: (ledgerId: string, input: AccountCreateInput) => request<{ id: string }>(`/api/ledgers/${ledgerId}/accounts`, {
    method: "POST",
    body: JSON.stringify(input),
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
  transactions: (ledgerId: string) => request<Array<{ id: string; occurredOn: string; description: string; kind: string }>>(`/api/ledgers/${ledgerId}/transactions`),
};
