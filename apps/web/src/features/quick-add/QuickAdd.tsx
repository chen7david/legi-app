import { useState } from "react";
import { ArrowRight, ArrowUpFromLine, Landmark, X } from "lucide-react";
import type { Account } from "../../app/api";
import type { QuickTransactionInput } from "@legi/shared";
import { CurrencyAmountInput } from "../../components/currency-amount-input";
import { CurrencyBadge, TransferRate } from "../../components/money";
import type { FxRateSnapshot } from "../../lib/currency";
import { convertMinor, formatMoney, majorToMinor } from "../../lib/currency";
import { useAccounts } from "../accounts/hooks/use-accounts";
import { usePeople } from "../people/hooks/use-people";
import { useQuickTransaction } from "./hooks/use-quick-transaction";

export type QuickKind = Extract<QuickTransactionInput["kind"], "expense" | "income" | "transfer" | "lend" | "borrow">;

const quickKinds: QuickKind[] = ["expense", "income", "transfer", "lend", "borrow"];

function defaultDescription(kind: QuickKind): string {
  switch (kind) {
    case "expense": return "Expense";
    case "income": return "Income";
    case "transfer": return "Transfer";
    case "lend": return "Loan";
    case "borrow": return "Borrowed";
  }
}

function labelForKind(kind: QuickKind): string {
  return kind === "lend" ? "Lend" : `${kind[0]!.toUpperCase()}${kind.slice(1)}`;
}

function titleForKind(kind: QuickKind): string {
  switch (kind) {
    case "expense": return "Record payment";
    case "income": return "Record income";
    case "transfer": return "Move money";
    case "lend": return "Lend money";
    case "borrow": return "Record borrowing";
  }
}

function accountOptions(accounts: readonly Account[], types: readonly string[]): Account[] {
  return accounts.filter((account) =>
    types.includes(account.type)
    && account.parentId !== null
    && account.personId === null
    && account.archivedAt === null,
  );
}

export function QuickAdd({
  ledgerId,
  displayCurrency,
  fxSnapshot,
  initialKind = "expense",
  initialAccountId = "",
  onClose,
}: {
  ledgerId: string;
  displayCurrency: string;
  fxSnapshot?: FxRateSnapshot | undefined;
  initialKind?: QuickKind;
  initialAccountId?: string;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<QuickKind>(initialKind);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [fromAccountId, setFromAccountId] = useState(initialAccountId);
  const [toAccountId, setToAccountId] = useState("");
  const [categoryAccountId, setCategoryAccountId] = useState("");
  const [incomeAccountId, setIncomeAccountId] = useState("");
  const [personId, setPersonId] = useState("");
  const [loanDueOn, setLoanDueOn] = useState("");
  const [loanChargeType, setLoanChargeType] = useState<"none" | "interest" | "flat">("none");
  const [loanInterestRate, setLoanInterestRate] = useState("");
  const [loanFee, setLoanFee] = useState("");
  const [error, setError] = useState("");
  const accountsQuery = useAccounts(ledgerId);
  const peopleQuery = usePeople(ledgerId, kind === "lend" || kind === "borrow");
  const quickTransaction = useQuickTransaction(ledgerId);
  const accounts = accountsQuery.data ?? [];
  const assetAccounts = accountOptions(accounts, ["asset"])
    .filter((account) => !["Receivables", "Currency Exchange"].includes(account.name));
  const fundingAccounts = accountOptions(accounts, ["asset", "liability"])
    .filter((account) => !["Receivables", "Payables", "Currency Exchange"].includes(account.name));
  const allExpenseAccounts = accountOptions(accounts, ["expense"]);
  const allIncomeAccounts = accountOptions(accounts, ["income"]);
  const people = peopleQuery.data ?? [];
  const defaultFunding = fundingAccounts.find((account) => account.name === "Chequing") ?? assetAccounts[0];
  const selectedFundingId = fromAccountId || defaultFunding?.id || "";
  const defaultDestination = assetAccounts.find((account) => account.name === "Chequing") ?? assetAccounts[0];
  const selectedDestinationId = toAccountId || defaultDestination?.id || "";
  const rates = fxSnapshot?.rates ?? {};

  const sourcePreview = accounts.find((item) => item.id === selectedFundingId);
  const destinationPreview = accounts.find((item) => item.id === selectedDestinationId);
  const amountCurrency = kind === "income" || kind === "borrow"
    ? destinationPreview?.currency
    : sourcePreview?.currency;
  const expenseAccounts = allExpenseAccounts.filter((account) => account.currency === sourcePreview?.currency);
  const incomeAccounts = allIncomeAccounts.filter((account) => account.currency === destinationPreview?.currency);
  const offeredCategory = expenseAccounts.find((account) => account.id === categoryAccountId);
  const defaultCategory = expenseAccounts.find((account) => account.name === "Other") ?? expenseAccounts[0];
  const selectedCategoryId = offeredCategory?.id ?? defaultCategory?.id ?? "";
  const offeredIncome = incomeAccounts.find((account) => account.id === incomeAccountId);
  const defaultIncome = incomeAccounts.find((account) => account.name === "Other Income") ?? incomeAccounts[0];
  const selectedIncomeId = offeredIncome?.id ?? defaultIncome?.id ?? "";
  const previewMinor = Number.isFinite(Number(amount)) && sourcePreview
    ? majorToMinor(Number(amount), sourcePreview.currency)
    : null;
  const convertedPreview = previewMinor !== null && sourcePreview && destinationPreview
    ? convertMinor(
        previewMinor,
        sourcePreview.currency,
        destinationPreview.currency,
        rates,
        fxSnapshot?.base ?? displayCurrency,
      )
    : null;

  async function save(): Promise<void> {
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid amount greater than zero.");
      return;
    }
    if (!navigator.onLine) {
      setError("You need to be online to save in this phase.");
      return;
    }

    const person = people.find((item) => item.id === personId);
    const sourceAccount = accounts.find((item) => item.id === selectedFundingId);
    const destinationAccount = accounts.find((item) => item.id === selectedDestinationId);
    const currencyAccount = kind === "income" || kind === "borrow" ? destinationAccount : sourceAccount;
    if (!currencyAccount) {
      setError("Add or choose an account first.");
      return;
    }
    const amountMinor = majorToMinor(parsedAmount, currencyAccount.currency);
    if (amountMinor === null || amountMinor <= 0) {
      setError(`Enter a valid amount in ${currencyAccount.currency}.`);
      return;
    }

    const input: QuickTransactionInput = {
      kind,
      occurredOn: new Date().toISOString().slice(0, 10),
      description: description.trim() || defaultDescription(kind),
      amountMinor,
      currency: currencyAccount.currency,
    };

    if (kind === "expense") {
      if (!selectedFundingId) {
        setError("Choose the account you paid from.");
        return;
      }
      if (selectedCategoryId) input.expenseAccountId = selectedCategoryId;
      input.fromAccountId = selectedFundingId;
    } else if (kind === "income") {
      if (!selectedDestinationId) {
        setError("Choose where the income landed.");
        return;
      }
      if (selectedIncomeId) input.incomeAccountId = selectedIncomeId;
      input.toAccountId = selectedDestinationId;
    } else if (kind === "transfer") {
      if (!selectedFundingId || !selectedDestinationId || selectedFundingId === selectedDestinationId) {
        setError("Choose two different accounts for the transfer.");
        return;
      }
      if (sourceAccount?.currency !== destinationAccount?.currency) {
        if (convertedPreview === null) {
          setError("An exchange rate is required to save this transfer.");
          return;
        }
        input.destinationAmountMinor = convertedPreview;
      }
      input.fromAccountId = selectedFundingId;
      input.toAccountId = selectedDestinationId;
    } else {
      if (!person) {
        setError("Choose a person.");
        return;
      }
      input.personId = person.id;
      if (kind === "lend") {
        input.fromAccountId = selectedFundingId;
        input.receivableAccountId = person.receivableAccountId;
        if (loanDueOn) input.dueOn = loanDueOn;
        if (loanChargeType === "interest") {
          const rate = Number(loanInterestRate);
          if (!Number.isFinite(rate) || rate <= 0) {
            setError("Enter a valid interest percentage.");
            return;
          }
          input.loanInterestBps = Math.round(rate * 100);
        }
        if (loanChargeType === "flat") {
          const feeMinor = sourceAccount
            ? majorToMinor(Number(loanFee), sourceAccount.currency)
            : null;
          if (feeMinor === null || feeMinor <= 0) {
            setError("Enter a valid flat fee.");
            return;
          }
          input.loanFeeMinor = feeMinor;
        }
      } else {
        input.toAccountId = selectedDestinationId;
        input.payableAccountId = person.payableAccountId;
      }
    }

    setError("");
    try {
      await quickTransaction.mutateAsync(input);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save.");
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="quick-sheet" role="dialog" aria-modal="true" aria-labelledby="quick-title">
        <header>
          <div><p className="eyebrow">New entry</p><h2 id="quick-title">{titleForKind(kind)}</h2></div>
          <button className="icon-button" aria-label="Close" onClick={onClose}><X /></button>
        </header>
        <div className="segments" aria-label="Transaction type">
          {quickKinds.map((item) => (
            <button key={item} className={kind === item ? "active" : ""} onClick={() => { setKind(item); setError(""); }}>
              {labelForKind(item)}
            </button>
          ))}
        </div>
        <CurrencyAmountInput
          currency={amountCurrency ?? "USD"}
          value={amount}
          onChange={setAmount}
          label="Amount"
          variant="hero"
          autoFocus
        />
        {kind === "expense" && <>
          <div className="transaction-explainer">
            <ArrowUpFromLine />
            <div><b>Money leaving your ledger</b><p>This works like a card payment or withdrawal. Choose the account you paid from and the category; the merchant does not need a Legi account.</p></div>
          </div>
          <AccountSelect label="Paid from" value={selectedFundingId} accounts={fundingAccounts} onChange={setFromAccountId} placeholder="Choose the account you paid from" />
          {sourcePreview && <AccountBalanceHint account={sourcePreview} />}
          <AccountSelect label="Expense category" value={selectedCategoryId} accounts={expenseAccounts} onChange={setCategoryAccountId} placeholder="Choose an expense category" />
          {!expenseAccounts.length && sourcePreview && <p className="field-hint">Other ({sourcePreview.currency}) will be created automatically.</p>}
        </>}
        {kind === "income" && <>
          <div className="transaction-explainer">
            <Landmark />
            <div><b>Money arriving from outside</b><p>This works like a deposit. The payer does not need a Legi account, and you do not need access to their account.</p></div>
          </div>
          <AccountSelect label="Deposit into" value={selectedDestinationId} accounts={assetAccounts} onChange={setToAccountId} placeholder="Choose where the money landed" />
          {destinationPreview && <AccountBalanceHint account={destinationPreview} />}
          <AccountSelect label="Income category" value={selectedIncomeId} accounts={incomeAccounts} onChange={setIncomeAccountId} placeholder="Choose an income category" />
          {!incomeAccounts.length && destinationPreview && <p className="field-hint">Other Income ({destinationPreview.currency}) will be created automatically.</p>}
        </>}
        {kind === "transfer" && <>
          <div className="transfer-panels">
            <div><span>From</span><AccountSelect label="" value={selectedFundingId} accounts={assetAccounts} onChange={setFromAccountId} hideLabel />{sourcePreview && <AccountBalanceHint account={sourcePreview} compact />}</div>
            <ArrowRight />
            <div><span>To</span><AccountSelect label="" value={selectedDestinationId} accounts={assetAccounts} onChange={setToAccountId} hideLabel />{destinationPreview && <AccountBalanceHint account={destinationPreview} compact />}</div>
          </div>
          {sourcePreview && destinationPreview && (
            <div className="transfer-preview">
              <div><small>You send</small><strong>{previewMinor === null ? "—" : formatMoney(previewMinor, sourcePreview.currency)}</strong><CurrencyBadge currency={sourcePreview.currency} /></div>
              <ArrowRight />
              <div><small>Arrives as</small><strong>{convertedPreview === null ? "—" : formatMoney(convertedPreview, destinationPreview.currency)}</strong><CurrencyBadge currency={destinationPreview.currency} /></div>
              {convertedPreview !== null && <TransferRate fromCurrency={sourcePreview.currency} toCurrency={destinationPreview.currency} rates={rates} baseCurrency={fxSnapshot?.base ?? displayCurrency} />}
              <span className="transfer-source">Display estimate in {displayCurrency} · no fee calculated</span>
            </div>
          )}
        </>}
        {(kind === "lend" || kind === "borrow") && <>
          <label className="text-field"><span>Person</span>
            <select className="select-field" value={personId} onChange={(event) => setPersonId(event.target.value)}>
              <option value="">Choose a person</option>
              {people.map((person) => <option key={person.id} value={person.id}>{person.displayName} · {person.currency}</option>)}
            </select>
          </label>
          <AccountSelect
            label={kind === "lend" ? "Lend from" : "Received into"}
            value={kind === "lend" ? selectedFundingId : selectedDestinationId}
            accounts={assetAccounts}
            onChange={kind === "lend" ? setFromAccountId : setToAccountId}
          />
          {(kind === "lend" ? sourcePreview : destinationPreview) && (
            <AccountBalanceHint account={(kind === "lend" ? sourcePreview : destinationPreview)!} />
          )}
        </>}
        {kind === "lend" && (
          <section className="loan-terms">
            <div className="loan-terms-heading"><p className="eyebrow">Return terms</p><h3>When should it come back?</h3></div>
            <label className="text-field"><span>Expected return date</span><input type="date" min={new Date().toISOString().slice(0, 10)} value={loanDueOn} onChange={(event) => setLoanDueOn(event.target.value)} /></label>
            <label className="text-field"><span>Agreed charge</span>
              <select className="select-field" value={loanChargeType} onChange={(event) => setLoanChargeType(event.target.value as typeof loanChargeType)}>
                <option value="none">No interest or fee</option>
                <option value="interest">Interest percentage</option>
                <option value="flat">Flat fee</option>
              </select>
            </label>
            {loanChargeType === "interest" && <label className="text-field"><span>Interest for this loan (%)</span><input inputMode="decimal" value={loanInterestRate} onChange={(event) => setLoanInterestRate(event.target.value.replace(/[^0-9.]/g, ""))} placeholder="5.00" /></label>}
            {loanChargeType === "flat" && <CurrencyAmountInput currency={sourcePreview?.currency ?? "USD"} value={loanFee} onChange={setLoanFee} label="Flat fee" />}
            <p className="helper-text">These terms are attached to the loan for reference. The cash movement records the principal you lend now.</p>
          </section>
        )}
        <label className="text-field">
          <span>{descriptionLabel(kind)}</span>
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={descriptionPlaceholder(kind)}
          />
        </label>
        {accountsQuery.error && <p className="form-error" role="alert">Could not load accounts: {accountsQuery.error.message}</p>}
        {peopleQuery.error && <p className="form-error" role="alert">Could not load people: {peopleQuery.error.message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={quickTransaction.isPending || accountsQuery.isLoading || ((kind === "lend" || kind === "borrow") && peopleQuery.isLoading)} onClick={() => void save()}>
          {quickTransaction.isPending
            ? "Saving…"
            : kind === "transfer"
              ? "Transfer money"
              : kind === "income"
                ? "Record income"
                : kind === "expense"
                  ? "Record payment"
                  : "Save"}
        </button>
      </section>
    </div>
  );
}

function AccountSelect({
  label,
  value,
  accounts,
  onChange,
  hideLabel = false,
  placeholder = "Choose an account",
}: {
  label: string;
  value: string;
  accounts: Account[];
  onChange: (id: string) => void;
  hideLabel?: boolean;
  placeholder?: string;
}) {
  return (
    <label className={`text-field ${hideLabel ? "compact-field" : ""}`}>
      {!hideLabel && <span>{label}</span>}
      <select className="select-field" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{placeholder}</option>
        {accounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {account.currency}</option>)}
      </select>
    </label>
  );
}

function descriptionLabel(kind: QuickKind): string {
  if (kind === "income") return "Paid by / note";
  if (kind === "expense") return "Merchant / note";
  return "Note";
}

function descriptionPlaceholder(kind: QuickKind): string {
  if (kind === "income") return "Who paid you? e.g. Acme Corp or payroll";
  if (kind === "expense") return "Who did you pay?";
  return "What was it for?";
}

function AccountBalanceHint({
  account,
  compact = false,
}: {
  account: Account;
  compact?: boolean;
}) {
  return (
    <span className={`selected-account-balance ${compact ? "compact" : ""}`}>
      <span>{account.type === "liability" ? "Current owed" : "Current balance"}</span>
      <strong>{formatMoney(account.balanceMinor, account.currency)}</strong>
    </span>
  );
}
