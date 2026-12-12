import { ArrowRight, RotateCcw } from "lucide-react";
import { MoneyValue } from "../../components/money";
import { useTransactions } from "../ledger/hooks/use-ledger-data";
import type { FxRateSnapshot } from "../../lib/currency";
import { transactionDisplayAmount } from "../../lib/currency";
import { transactionFlowLabel } from "../../lib/transactions";
import { useAccounts } from "../accounts/hooks/use-accounts";
import { useReverseTransaction } from "./hooks/use-reverse-transaction";

export function Activity({
  ledgerId,
  displayCurrency,
  fxSnapshot,
}: {
  ledgerId: string;
  displayCurrency: string;
  fxSnapshot?: FxRateSnapshot | undefined;
}) {
  const transactions = useTransactions(ledgerId);
  const accounts = useAccounts(ledgerId);
  const reverseTransaction = useReverseTransaction(ledgerId);
  const rates = fxSnapshot?.rates ?? {};
  return (
    <section className="screen">
      <header className="page-heading"><div><p className="eyebrow">Ledger history</p><h1>Activity</h1></div></header>
      {transactions.error && <p className="form-error" role="alert">Could not load activity: {transactions.error.message}</p>}
      <div className="list-card">
        {transactions.data?.map((item) => {
          const amount = transactionDisplayAmount(item);
          return (
            <div className={`list-row activity-row ${item.reversedByTransactionId ? "is-reversed" : ""}`} key={item.id}>
              <span className="icon-disc activity-icon"><ArrowRight /></span>
              <span className="row-name">
                <b>{item.description}</b>
                <small>{item.occurredOn} · {item.kind.replaceAll("_", " ")}{transactionTerms(item)}</small>
                <span className="transaction-route">{transactionFlowLabel(item, accounts.data ?? [])}</span>
              </span>
              {amount && <MoneyValue amountMinor={amount.amountMinor} currency={amount.currency} displayCurrency={displayCurrency} rates={rates} />}
              {!item.reversesTransactionId && !item.reversedByTransactionId && (
                <button
                  className="reverse-button"
                  aria-label={`Reverse ${item.description}`}
                  disabled={reverseTransaction.isPending}
                  onClick={() => {
                    if (window.confirm(`Reverse “${item.description}”? Opposite entries will restore the previous balances.`)) {
                      reverseTransaction.mutate(item.id);
                    }
                  }}
                >
                  <RotateCcw />
                </button>
              )}
              {item.reversedByTransactionId && <span className="reversed-badge">Reversed</span>}
            </div>
          );
        })}
        {!transactions.isLoading && !transactions.error && !transactions.data?.length && <p className="empty">No transactions yet.</p>}
      </div>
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
