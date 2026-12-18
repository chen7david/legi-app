import { useState } from "react";
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, ChevronDown, ChevronUp, Pencil, Plus, ShieldCheck, Users, WalletCards } from "lucide-react";
import type { Dashboard } from "../../app/api";
import { ActionMenu } from "../../components/action-menu";
import { MoneyValue, RateStatus } from "../../components/money";
import { TransactionIcon } from "../../components/transaction-icon";
import type { FxRateSnapshot } from "../../lib/currency";
import {
  accountNetWorth,
  formatMoney,
  peopleTotals,
  transactionDisplayAmount,
} from "../../lib/currency";
import { transactionFlowLabel, transactionKindLabel } from "../../lib/transactions";

const ACCOUNT_PREVIEW_LIMIT = 6;

export function Home({
  userName,
  data,
  loading,
  error,
  displayCurrency,
  fxSnapshot,
  onAddAccount,
  onRecordExpense,
  onRecordIncome,
  onRecordPaymentForAccount,
  onEditAccount,
  onViewAccountHistory,
  onViewActivity,
}: {
  userName: string;
  data?: Dashboard;
  loading: boolean;
  error: string;
  displayCurrency: string;
  fxSnapshot?: FxRateSnapshot | undefined;
  onAddAccount: () => void;
  onRecordExpense: () => void;
  onRecordIncome: () => void;
  onRecordPaymentForAccount: (accountId: string) => void;
  onEditAccount: (account: Dashboard["accounts"][number]) => void;
  onViewAccountHistory: (account: Dashboard["accounts"][number]) => void;
  onViewActivity: () => void;
}) {
  const [showAllAccounts, setShowAllAccounts] = useState(false);
  if (loading) return <section className="screen"><div className="skeleton" /></section>;
  const rates = fxSnapshot?.rates ?? {};
  const accounts = data?.accounts ?? [];
  const people = data?.people ?? [];
  const visibleAccounts = accounts.filter((account) =>
    (account.type === "asset" || account.type === "liability")
    && account.parentId !== null
    && account.personId === null
    && account.archivedAt === null
    && !["Payables", "Receivables", "Currency Exchange"].includes(account.name),
  );
  const shownAccounts = showAllAccounts ? visibleAccounts : visibleAccounts.slice(0, ACCOUNT_PREVIEW_LIMIT);
  const netWorth = accountNetWorth(accounts, displayCurrency, rates);
  const owedToYou = peopleTotals(people, "owedToYouMinor", displayCurrency, rates);
  const youOwe = peopleTotals(people, "youOweMinor", displayCurrency, rates);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <section className="screen dashboard-screen">
      <header className="page-heading">
        <div><p className="eyebrow">{greeting}, {userName.split(" ")[0]}</p><h1>Your money, in focus.</h1></div>
        <span className="privacy-chip"><ShieldCheck /> Private</span>
      </header>
      <article className="net-card">
        <div className="net-card-head"><span>Total net worth</span><span className="live-pill"><i /> Estimate</span></div>
        <strong>
          {netWorth.amountMinor === null
            ? "Conversion unavailable"
            : `${formatMoney(netWorth.amountMinor, displayCurrency)} ${displayCurrency}`}
        </strong>
        <div className="net-card-foot"><RateStatus snapshot={fxSnapshot} /></div>
      </article>
      {error && <p className="form-error" role="alert">Could not load your ledger: {error}</p>}
      <div className="summary-grid">
        <article>
          <span className="summary-icon positive"><WalletCards /></span>
          <div><p>Owed to you</p><strong>{owedToYou.amountMinor === null ? "—" : `${formatMoney(owedToYou.amountMinor, displayCurrency)} ${displayCurrency}`}</strong></div>
        </article>
        <article>
          <span className="summary-icon neutral"><Users /></span>
          <div><p>You owe</p><strong>{youOwe.amountMinor === null ? "—" : `${formatMoney(youOwe.amountMinor, displayCurrency)} ${displayCurrency}`}</strong></div>
        </article>
      </div>
      <div className="accounts-heading">
        <div><p className="eyebrow">Accounts</p><h2>Where your money lives</h2></div>
        <div className="account-heading-actions">
          <button className="income-shortcut-button" onClick={onRecordIncome}><ArrowDownToLine /> Record income</button>
          <button className="expense-shortcut-button" onClick={onRecordExpense}><ArrowUpFromLine /> Record payment</button>
          <button className="add-account-button" onClick={onAddAccount}><Plus /> Add account</button>
        </div>
      </div>
      <div className="account-list">
        {shownAccounts.map((account) => (
          <div className="account-row" key={account.id}>
            <button className="account-record-button" onClick={() => onViewAccountHistory(account)}>
              <span className="icon-disc account-icon">{account.name.slice(0, 1)}</span>
              <span className="row-name"><b>{account.name}</b><small>View history and running balance</small></span>
              <MoneyValue
                amountMinor={account.balanceMinor}
                currency={account.currency}
                displayCurrency={displayCurrency}
                rates={rates}
                className={`account-balance ${account.balanceMinor < 0 ? "money-negative" : ""}`}
              />
            </button>
            <ActionMenu
              className="account-action-menu"
              label={`Actions for ${account.name}`}
              items={[
                {
                  label: "Record payment",
                  icon: <ArrowUpFromLine />,
                  onSelect: () => onRecordPaymentForAccount(account.id),
                },
                {
                  label: "Edit account",
                  icon: <Pencil />,
                  onSelect: () => onEditAccount(account),
                },
              ]}
            />
          </div>
        ))}
        {visibleAccounts.length > ACCOUNT_PREVIEW_LIMIT && (
          <button className="account-list-toggle" aria-expanded={showAllAccounts} onClick={() => setShowAllAccounts((current) => !current)}>
            {showAllAccounts
              ? <><ChevronUp /> Show fewer accounts</>
              : <><ChevronDown /> Show all {visibleAccounts.length} accounts</>}
          </button>
        )}
        {!visibleAccounts.length && (
          <div className="empty account-empty">
            <WalletCards />
            <p>Add the accounts you actually use. You can create as many as you need.</p>
            <button className="outline-button" onClick={onAddAccount}><Plus /> Add your first account</button>
          </div>
        )}
      </div>
      <SectionTitle title="Recent activity" action="See all" onClick={onViewActivity} />
      <div className="list-card">
        {(data?.transactions ?? []).map((transaction) => {
          const amount = transactionDisplayAmount(transaction);
          return (
            <div className="list-row" key={transaction.id}>
              <TransactionIcon kind={transaction.kind} />
              <span className="row-name">
                <b>{transaction.description}</b>
                <small>{transaction.occurredOn} · {transactionKindLabel(transaction.kind)}</small>
                <span className="transaction-route">{transactionFlowLabel(transaction, accounts)}</span>
              </span>
              {amount && <MoneyValue
                amountMinor={amount.amountMinor}
                currency={amount.currency}
                displayCurrency={displayCurrency}
                rates={rates}
                className="activity-amount"
              />}
            </div>
          );
        })}
        {!data?.transactions?.length && <p className="empty">Your activity will appear here.</p>}
      </div>
    </section>
  );
}

function SectionTitle({ title, action, onClick }: { title: string; action: string; onClick?: () => void }) {
  return <div className="section-title"><h2>{title}</h2><button onClick={onClick}>{action}<ArrowRight /></button></div>;
}
