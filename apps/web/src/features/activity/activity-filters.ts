import type { Transaction } from "../../app/api";
import { transactionKindLabel } from "../../lib/transactions";

export type ActivityStatusFilter = "" | "active" | "reversed";

export type ActivityFilters = {
  q: string;
  kind: string;
  account: string;
  from: string;
  to: string;
  status: ActivityStatusFilter;
};

export const EMPTY_ACTIVITY_FILTERS: ActivityFilters = {
  q: "",
  kind: "",
  account: "",
  from: "",
  to: "",
  status: "",
};

export function parseActivityFilters(search: string): ActivityFilters {
  const params = new URLSearchParams(search);
  const status = params.get("status");
  return {
    q: params.get("q")?.trim() ?? "",
    kind: params.get("kind")?.trim() ?? "",
    account: params.get("account")?.trim() ?? "",
    from: dateParam(params.get("from")),
    to: dateParam(params.get("to")),
    status: status === "active" || status === "reversed" ? status : "",
  };
}

export function serializeActivityFilters(filters: ActivityFilters): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.kind) params.set("kind", filters.kind);
  if (filters.account) params.set("account", filters.account);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.status) params.set("status", filters.status);
  const search = params.toString();
  return search ? `?${search}` : "";
}

export function hasActiveActivityFilters(filters: ActivityFilters): boolean {
  return Object.values(filters).some(Boolean);
}

export function filterActivityTransactions(
  transactions: readonly Transaction[],
  filters: ActivityFilters,
): Transaction[] {
  const query = filters.q.toLocaleLowerCase();
  return transactions.filter((transaction) => {
    if (filters.kind && transaction.kind !== filters.kind) return false;
    if (filters.account && !transaction.postings.some((posting) => posting.accountId === filters.account)) {
      return false;
    }
    if (filters.from && transaction.occurredOn < filters.from) return false;
    if (filters.to && transaction.occurredOn > filters.to) return false;
    if (filters.status === "active" && isReversedEntry(transaction)) return false;
    if (filters.status === "reversed" && !isReversedEntry(transaction)) return false;
    if (!query) return true;
    const haystack = [
      transaction.description,
      transaction.notes ?? "",
      transaction.externalId ?? "",
      transactionKindLabel(transaction.kind),
    ].join(" ").toLocaleLowerCase();
    return haystack.includes(query);
  });
}

function isReversedEntry(transaction: Transaction): boolean {
  return Boolean(
    transaction.reversedByTransactionId
    || transaction.reversesTransactionId
    || transaction.kind === "reversal",
  );
}

function dateParam(value: string | null): string {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}
