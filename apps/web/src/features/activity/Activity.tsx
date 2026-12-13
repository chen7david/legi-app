import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { Transaction } from "../../app/api";
import { MoneyValue } from "../../components/money";
import { useToast } from "../../components/toast/ToastProvider";
import { TransactionIcon } from "../../components/transaction-icon";
import { useTransactions } from "../ledger/hooks/use-ledger-data";
import type { FxRateSnapshot } from "../../lib/currency";
import { transactionDisplayAmount } from "../../lib/currency";
import { transactionFlowLabel, transactionKindLabel } from "../../lib/transactions";
import { useAccounts } from "../accounts/hooks/use-accounts";
import { ActivityFilterBar } from "./ActivityFilterBar";
import {
  EMPTY_ACTIVITY_FILTERS,
  filterActivityTransactions,
  hasActiveActivityFilters,
  parseActivityFilters,
  serializeActivityFilters,
} from "./activity-filters";
import { ReverseTransactionSheet } from "./ReverseTransactionSheet";

export function Activity({
  ledgerId,
  displayCurrency,
  fxSnapshot,
  search,
  onSearchChange,
}: {
  ledgerId: string;
  displayCurrency: string;
  fxSnapshot?: FxRateSnapshot | undefined;
  search: string;
  onSearchChange: (search: string) => void;
}) {
  const transactions = useTransactions(ledgerId);
  const accounts = useAccounts(ledgerId);
  const toast = useToast();
  const [reverseTarget, setReverseTarget] = useState<Transaction | null>(null);
  const rates = fxSnapshot?.rates ?? {};
  const filters = useMemo(() => parseActivityFilters(search), [search]);
  const filteredTransactions = useMemo(
    () => filterActivityTransactions(transactions.data ?? [], filters),
    [filters, transactions.data],
  );
  const filterableAccounts = useMemo(
    () => [...(accounts.data ?? [])]
      .filter((account) =>
        !account.archivedAt
        && account.parentId !== null
        && account.personId === null
        && (account.type === "asset" || account.type === "liability")
        && !account.isSystem
        && !["Payables", "Receivables", "Currency Exchange"].includes(account.name)
      )
      .sort((left, right) => left.name.localeCompare(right.name)),
    [accounts.data],
  );

  function changeFilters(next: typeof filters): void {
    onSearchChange(serializeActivityFilters(next));
  }

  async function copyFilteredLink(): Promise<void> {
    const url = new URL("/activity", window.location.origin);
    url.search = serializeActivityFilters(filters);
    try {
      await navigator.clipboard.writeText(url.toString());
      toast.success("Filtered activity link copied");
    } catch {
      toast.error("Could not copy the filtered link");
    }
  }

  return (
    <section className="screen">
      <header className="page-heading"><div><p className="eyebrow">Ledger history</p><h1>Activity</h1></div></header>
      <ActivityFilterBar
        filters={filters}
        accounts={filterableAccounts}
        visibleCount={filteredTransactions.length}
        totalCount={transactions.data?.length ?? 0}
        active={hasActiveActivityFilters(filters)}
        onChange={changeFilters}
        onClear={() => changeFilters(EMPTY_ACTIVITY_FILTERS)}
        onCopyLink={() => void copyFilteredLink()}
      />
      {transactions.error && <p className="form-error" role="alert">Could not load activity: {transactions.error.message}</p>}
      <div className="list-card">
        {filteredTransactions.map((item) => {
          const amount = transactionDisplayAmount(item);
          return (
            <div className={`list-row activity-row ${item.reversedByTransactionId ? "is-reversed" : ""}`} key={item.id}>
              <TransactionIcon kind={item.kind} />
              <span className="row-name">
                <b>{item.description}</b>
                <small>{item.occurredOn} · {transactionKindLabel(item.kind)}{transactionTerms(item)}</small>
                <span className="transaction-route">{transactionFlowLabel(item, accounts.data ?? [])}</span>
              </span>
              {amount && <MoneyValue amountMinor={amount.amountMinor} currency={amount.currency} displayCurrency={displayCurrency} rates={rates} />}
              {!item.reversesTransactionId && !item.reversedByTransactionId && (
                <button
                  className="reverse-button"
                  aria-label={`Reverse ${item.description}`}
                  onClick={() => setReverseTarget(item)}
                >
                  <RotateCcw />
                </button>
              )}
              {item.reversedByTransactionId && <span className="reversed-badge">Reversed</span>}
            </div>
          );
        })}
        {!transactions.isLoading && !transactions.error && !transactions.data?.length && <p className="empty">No transactions yet.</p>}
        {!transactions.isLoading && !transactions.error && Boolean(transactions.data?.length) && !filteredTransactions.length && (
          <div className="activity-empty">
            <p>No entries match these filters.</p>
            <button type="button" className="outline-button" onClick={() => changeFilters(EMPTY_ACTIVITY_FILTERS)}>Clear filters</button>
          </div>
        )}
      </div>
      {reverseTarget && <ReverseTransactionSheet ledgerId={ledgerId} transaction={reverseTarget} onClose={() => setReverseTarget(null)} />}
    </section>
  );
}

function transactionTerms(transaction: {
  dueOn: string | null;
  loanInterestBps: number | null;
  loanFeeMinor: number | null;
}): string {
  const terms: string[] = [];
  if (transaction.dueOn) terms.push(`return by ${transaction.dueOn}`);
  if (transaction.loanInterestBps) terms.push(`${transaction.loanInterestBps / 100}% interest`);
  if (transaction.loanFeeMinor) terms.push("flat fee");
  return terms.length ? ` · ${terms.join(" · ")}` : "";
}
