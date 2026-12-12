import { useMemo } from "react";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Account } from "../../app/api";
import { MoneyValue } from "../../components/money";
import type { FxRateSnapshot } from "../../lib/currency";
import { formatMoney } from "../../lib/currency";
import { transactionFlowLabel } from "../../lib/transactions";
import { useAccounts } from "./hooks/use-accounts";
import { useTransactions } from "../ledger/hooks/use-ledger-data";

export function AccountHistory({
  ledgerId,
  account,
  displayCurrency,
  fxSnapshot,
  onBack,
}: {
  ledgerId: string;
  account: Account;
  displayCurrency: string;
  fxSnapshot?: FxRateSnapshot | undefined;
  onBack: () => void;
}) {
  const accounts = useAccounts(ledgerId);
  const transactions = useTransactions(ledgerId);
  const rates = fxSnapshot?.rates ?? {};
  const allAccounts = accounts.data ?? [];
  const entries = useMemo(() => {
    const oldestFirst = [...(transactions.data ?? [])]
      .filter((transaction) => transaction.postings.some((posting) => posting.accountId === account.id))
      .reverse();
    let running = 0;
    return oldestFirst.map((transaction) => {
      const posting = transaction.postings.find((item) => item.accountId === account.id);
      const nativeDelta = posting?.amountMinor ?? 0;
      running += account.type === "liability" ? -nativeDelta : nativeDelta;
      return {
        transaction,
        impactMinor: account.type === "liability" ? -nativeDelta : nativeDelta,
        runningMinor: running,
      };
    }).reverse();
  }, [account.id, account.type, transactions.data]);

  return (
    <section className="screen account-history-screen">
      <button className="back-button" onClick={onBack}><ArrowLeft /> Back to overview</button>
      <header className="page-heading account-history-heading">
        <div><p className="eyebrow">Transaction history</p><h1>{account.name}</h1></div>
        <MoneyValue amountMinor={account.balanceMinor} currency={account.currency} displayCurrency={displayCurrency} rates={rates} className="history-total" />
      </header>
      <div className="history-note">Every posting affecting this account is listed below with the resulting running balance.</div>
      {accounts.error && <p className="form-error" role="alert">Could not load accounts: {accounts.error.message}</p>}
      {transactions.error && <p className="form-error" role="alert">Could not load history: {transactions.error.message}</p>}
      <div className="list-card account-history-list">
        {entries.map(({ transaction, impactMinor, runningMinor }) => (
          <div className="list-row account-history-row" key={transaction.id}>
            <span className={`icon-disc ${impactMinor >= 0 ? "history-in" : "history-out"}`}>
              {impactMinor >= 0 ? <ArrowDownLeft /> : <ArrowUpRight />}
            </span>
            <span className="row-name">
              <b>{transaction.description}</b>
              <small>{transaction.occurredOn} · {transactionFlowLabel(transaction, allAccounts)}</small>
              <span className="history-running">Balance {formatMoney(runningMinor, account.currency)}</span>
            </span>
            <MoneyValue amountMinor={impactMinor} currency={account.currency} displayCurrency={displayCurrency} rates={rates} />
          </div>
        ))}
        {!transactions.isLoading && !entries.length && <p className="empty">No transactions affect this account yet.</p>}
      </div>
    </section>
  );
}
