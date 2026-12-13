import { CalendarDays, Link2, Search, SlidersHorizontal, X } from "lucide-react";
import type { Account } from "../../app/api";
import { currencyFlag } from "../../lib/currency";
import type { ActivityFilters } from "./activity-filters";

const KIND_OPTIONS = [
  ["income", "Income"],
  ["expense", "Expense"],
  ["transfer", "Transfer"],
  ["card_payment", "Card payment"],
  ["lend", "Lent"],
  ["borrow", "Borrowed"],
  ["repayment_in", "Repayment received"],
  ["repayment_out", "Repayment sent"],
  ["debt_forgiveness", "Debt forgiven"],
  ["opening_balance", "Opening balance"],
  ["reversal", "Reversal"],
  ["exchange", "Currency exchange"],
  ["adjustment", "Adjustment"],
  ["other", "Other"],
] as const;

export function ActivityFilterBar({
  filters,
  accounts,
  visibleCount,
  totalCount,
  active,
  onChange,
  onClear,
  onCopyLink,
}: {
  filters: ActivityFilters;
  accounts: readonly Account[];
  visibleCount: number;
  totalCount: number;
  active: boolean;
  onChange: (filters: ActivityFilters) => void;
  onClear: () => void;
  onCopyLink: () => void;
}) {
  function change<K extends keyof ActivityFilters>(key: K, value: ActivityFilters[K]): void {
    onChange({ ...filters, [key]: value });
  }

  return (
    <section className="activity-filter-card" aria-label="Filter activity">
      <div className="activity-filter-primary">
        <label className="activity-search-field">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={filters.q}
            onChange={(event) => change("q", event.target.value)}
            placeholder="Search activity, notes, or references"
            aria-label="Search activity"
          />
          {filters.q && (
            <button type="button" aria-label="Clear search" onClick={() => change("q", "")}>
              <X />
            </button>
          )}
        </label>
        <button className="activity-copy-link" type="button" onClick={onCopyLink}>
          <Link2 />
          <span>Copy filtered link</span>
        </button>
      </div>

      <div className="activity-filter-grid">
        <label className="activity-filter-field">
          <span>Type</span>
          <select value={filters.kind} onChange={(event) => change("kind", event.target.value)}>
            <option value="">All activity</option>
            {KIND_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="activity-filter-field activity-account-filter">
          <span>Account</span>
          <select value={filters.account} onChange={(event) => change("account", event.target.value)}>
            <option value="">All accounts</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {currencyFlag(account.currency)} {account.name} · {account.currency}
              </option>
            ))}
            {filters.account && !accounts.some((account) => account.id === filters.account) && (
              <option value={filters.account}>Linked account unavailable</option>
            )}
          </select>
        </label>
        <label className="activity-filter-field">
          <span>From</span>
          <span className="activity-date-control">
            <CalendarDays aria-hidden="true" />
            <input type="date" value={filters.from} onChange={(event) => change("from", event.target.value)} />
          </span>
        </label>
        <label className="activity-filter-field">
          <span>To</span>
          <span className="activity-date-control">
            <CalendarDays aria-hidden="true" />
            <input type="date" value={filters.to} onChange={(event) => change("to", event.target.value)} />
          </span>
        </label>
        <label className="activity-filter-field">
          <span>Status</span>
          <select
            value={filters.status}
            onChange={(event) => change("status", event.target.value as ActivityFilters["status"])}
          >
            <option value="">Any status</option>
            <option value="active">Active only</option>
            <option value="reversed">Reversed only</option>
          </select>
        </label>
      </div>

      <div className="activity-filter-foot">
        <span aria-live="polite">
          <SlidersHorizontal />
          {active ? `${visibleCount} of ${totalCount} entries` : `${totalCount} ${totalCount === 1 ? "entry" : "entries"}`}
        </span>
        {active && <button type="button" onClick={onClear}>Clear filters</button>}
      </div>
    </section>
  );
}
