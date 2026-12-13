import { useMemo, useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import type { Transaction } from "../../app/api";
import { MoneyValue } from "../../components/money";
import { TransactionIcon } from "../../components/transaction-icon";
import type { FxRateSnapshot } from "../../lib/currency";
import { formatMoney } from "../../lib/currency";
import { transactionFlowLabel } from "../../lib/transactions";
import { useAccounts } from "./hooks/use-accounts";
import { useTransactions } from "../ledger/hooks/use-ledger-data";
import { ReverseTransactionSheet } from "../activity/ReverseTransactionSheet";

export function AccountHistory({
  ledgerId,
  accountId,
  displayCurrency,
  fxSnapshot,
  onBack,
}: {
  ledgerId: string;
  accountId: string;
  displayCurrency: string;
  fxSnapshot?: FxRateSnapshot | undefined;
  onBack: () => void;
}) {
  const accounts = useAccounts(ledgerId);
  const transactions = useTransactions(ledgerId);
  const [reverseTarget, setReverseTarget] = useState<Transaction | null>(null);
  const rates = fxSnapshot?.rates ?? {};
  const allAccounts = accounts.data ?? [];
  const currentAccount = allAccounts.find((item) => item.id === accountId) ?? null;
  const entries = useMemo(() => {
    if (!currentAccount) return [];
    const oldestFirst = [...(transactions.data ?? [])]
      .filter((transaction) => transaction.postings.some((posting) => posting.accountId === currentAccount.id))
      .reverse();
    let running = 0;
    return oldestFirst.map((transaction) => {
      const posting = transaction.postings.find((item) => item.accountId === currentAccount.id);
      const nativeDelta = posting?.amountMinor ?? 0;
      running += currentAccount.type === "liability" ? -nativeDelta : nativeDelta;
      return {
        transaction,
        impactMinor: currentAccount.type === "liability" ? -nativeDelta : nativeDelta,
        runningMinor: running,
      };
    }).reverse();
  }, [currentAccount, transactions.data]);

  if (accounts.isLoading) {
    return <section className="screen"><div className="skeleton" /></section>;
  }
  if (!currentAccount) {
    return (
      <section className="screen">
        <button className="back-button" onClick={onBack}><ArrowLeft /> Back to overview</button>
        <p className="form-error" role="alert">This account could not be found. It may have been removed.</p>
      </section>
    );
  }

  return (
    <section className="screen account-history-screen">
      <button className="back-button" onClick={onBack}><ArrowLeft /> Back to overview</button>
      <header className="page-heading account-history-heading">
        <div><p className="eyebrow">Transaction history</p><h1>{currentAccount.name}</h1></div>
        <MoneyValue amountMinor={currentAccount.balanceMinor} currency={currentAccount.currency} displayCurrency={displayCurrency} rates={rates} className="history-total" />
      </header>
      <div className="history-note">Every posting affecting this account is listed below with the resulting running balance.</div>
      {accounts.error && <p className="form-error" role="alert">Could not load accounts: {accounts.error.message}</p>}
      {transactions.error && <p className="form-error" role="alert">Could not load history: {transactions.error.message}</p>}
      <div className="list-card account-history-list">
        {entries.map(({ transaction, impactMinor, runningMinor }) => (
          <article className="history-entry" key={transaction.id}>
            <div className="list-row account-history-row">
              <TransactionIcon kind={transaction.kind} />
              <span className="row-name">
                <b>{transaction.description}</b>
                <small>{transaction.occurredOn} · {transactionFlowLabel(transaction, allAccounts)}</small>
                <span className="history-running">Balance {formatMoney(runningMinor, currentAccount.currency)}</span>
              </span>
              <MoneyValue
                amountMinor={impactMinor}
                currency={currentAccount.currency}
                displayCurrency={displayCurrency}
                rates={rates}
                className={impactMinor < 0 ? "money-negative" : ""}
              />
              {!transaction.reversesTransactionId && !transaction.reversedByTransactionId && (
                <button
                  className="reverse-button"
                  aria-label={`Reverse ${transaction.description}`}
                  onClick={() => setReverseTarget(transaction)}
                >
                  <RotateCcw />
                </button>
              )}
              {transaction.reversedByTransactionId && <span className="reversed-badge">Reversed</span>}
            </div>
            <details className="history-reference">
              <summary>Reference and linked IDs</summary>
              <dl>
                <div><dt>Account ID</dt><dd>{currentAccount.id}</dd></div>
                <div><dt>Transaction ID</dt><dd>{transaction.id}</dd></div>
                <div><dt>External reference</dt><dd>{transaction.externalId || "None"}</dd></div>
                <div><dt>Linked transaction</dt><dd>{transaction.reversedByTransactionId || transaction.reversesTransactionId || "None"}</dd></div>
                <div><dt>Note</dt><dd>{transaction.notes || "None"}</dd></div>
              </dl>
            </details>
          </article>
        ))}
        {!transactions.isLoading && !entries.length && <p className="empty">No transactions affect this account yet.</p>}
      </div>
      {reverseTarget && <ReverseTransactionSheet ledgerId={ledgerId} transaction={reverseTarget} onClose={() => setReverseTarget(null)} />}
    </section>
  );
}
