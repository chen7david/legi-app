import { useState } from "react";
import { ArrowRight, ArrowUpFromLine, CreditCard, HandCoins, Landmark, X } from "lucide-react";
import type { QuickTransactionInput } from "@legi/shared";
import { CurrencyAmountInput } from "../../components/currency-amount-input";
import { CurrencyBadge, TransferRate } from "../../components/money";
import { useDialog } from "../../hooks/use-dialog";
import type { FxRateSnapshot } from "../../lib/currency";
import { convertMinor, formatMoney, majorToMinor } from "../../lib/currency";
import { localISODate } from "../../lib/dates";
import { useAccounts } from "../accounts/hooks/use-accounts";
import { usePeople } from "../people/hooks/use-people";
import { LoanTermsFields, type LoanChargeType } from "./LoanTermsFields";
import { useQuickAddAccountContext } from "./hooks/use-quick-add-account-context";
import { useQuickTransaction } from "./hooks/use-quick-transaction";
import { filterPeopleForAccountContext } from "./quick-add-account-context";
import {
  accountOptions,
  defaultDescription,
  descriptionLabel,
  descriptionPlaceholder,
  labelForKind,
  quickKinds,
  titleForKind,
  type QuickKind,
} from "./quick-add-model";
import { AccountBalanceHint, AccountSelect } from "./quick-add-fields";

export type { QuickKind } from "./quick-add-model";

export function QuickAdd({
  ledgerId,
  displayCurrency,
  fxSnapshot,
  initialKind = "expense",
  initialAccountId = "",
  initialPersonId = "",
  initialForgivenessDirection = "owed_to_me",
  onClose,
}: {
  ledgerId: string;
  displayCurrency: string;
  fxSnapshot?: FxRateSnapshot | undefined;
  initialKind?: QuickKind;
  initialAccountId?: string;
  initialPersonId?: string;
  initialForgivenessDirection?: "owed_to_me" | "i_owe";
  onClose: () => void;
}) {
  const [kind, setKind] = useState<QuickKind>(initialKind);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [fromAccountId, setFromAccountId] = useState(initialAccountId);
  const [toAccountId, setToAccountId] = useState("");
  const [categoryAccountId, setCategoryAccountId] = useState("");
  const [incomeAccountId, setIncomeAccountId] = useState("");
  const [personId, setPersonId] = useState(initialPersonId);
  const [forgivenessDirection, setForgivenessDirection] = useState<"owed_to_me" | "i_owe">(initialForgivenessDirection);
  const [loanDueOn, setLoanDueOn] = useState("");
  const [loanChargeType, setLoanChargeType] = useState<LoanChargeType>("none");
  const [loanInterestRate, setLoanInterestRate] = useState("");
  const [loanFee, setLoanFee] = useState("");
  const [error, setError] = useState("");
  const accountsQuery = useAccounts(ledgerId);
  const usesPerson = ["lend", "borrow", "repayment_in", "repayment_out", "debt_forgiveness"].includes(kind);
  const peopleQuery = usePeople(ledgerId, usesPerson);
  const quickTransaction = useQuickTransaction(ledgerId);
  const dialogRef = useDialog<HTMLElement>(onClose);
  const accounts = accountsQuery.data ?? [];
  const contextAccount = accounts.find((account) => account.id === initialAccountId);
  const assetAccounts = accountOptions(accounts, ["asset"])
    .filter((account) => !["Receivables", "Currency Exchange"].includes(account.name));
  const fundingAccounts = accountOptions(accounts, ["asset", "liability"])
    .filter((account) => !["Receivables", "Payables", "Currency Exchange"].includes(account.name));
  const allExpenseAccounts = accountOptions(accounts, ["expense"]);
  const allIncomeAccounts = accountOptions(accounts, ["income"]);
  const people = filterPeopleForAccountContext(peopleQuery.data ?? [], contextAccount);
  const selectedPerson = people.find((person) => person.id === personId);
  const personAssetAccounts = selectedPerson
    ? assetAccounts.filter((account) => account.currency === selectedPerson.currency)
    : assetAccounts;
  const personFundingAccounts = selectedPerson
    ? fundingAccounts.filter((account) => account.currency === selectedPerson.currency)
    : fundingAccounts;
  const { selectedFundingId, selectedDestinationId, contextUnavailable, changeKind } = useQuickAddAccountContext({
    kind,
    contextAccount,
    fromAccountId,
    toAccountId,
    fundingAccounts,
    assetAccounts,
    personAssetAccounts,
    personFundingAccounts,
    onKindChange: setKind,
    onFromAccountChange: setFromAccountId,
    onToAccountChange: setToAccountId,
    onClearError: () => setError(""),
  });
  const rates = fxSnapshot?.rates ?? {};

  const sourcePreview = accounts.find((item) => item.id === selectedFundingId);
  const destinationPreview = accounts.find((item) => item.id === selectedDestinationId);
  const isCardPayment = kind === "transfer" && destinationPreview?.type === "liability";
  const cardCurrencyMismatch = isCardPayment && sourcePreview !== undefined && sourcePreview.currency !== destinationPreview.currency;
  const amountCurrency = kind === "debt_forgiveness"
    ? selectedPerson?.currency
    : kind === "income" || kind === "borrow" || kind === "repayment_in"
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
  function save(): void {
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
    const currency = kind === "debt_forgiveness"
      ? person?.currency
      : kind === "income" || kind === "borrow" || kind === "repayment_in"
        ? destinationAccount?.currency
        : sourceAccount?.currency;
    const currencyAccount = currency ? { currency } : undefined;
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
      occurredOn: localISODate(),
      description: description.trim() || `${defaultDescription(kind)}${person ? ` — ${person.displayName}` : ""}`,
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
      if (destinationAccount?.type === "liability") {
        if (sourceAccount?.currency !== destinationAccount.currency) {
          setError(`Pay ${destinationAccount.name} from an account in ${destinationAccount.currency}.`);
          return;
        }
        input.kind = "card_payment";
        input.fromAccountId = selectedFundingId;
        input.cardAccountId = selectedDestinationId;
        if (!description.trim()) input.description = `Payment to ${destinationAccount.name}`;
      } else if (sourceAccount?.currency !== destinationAccount?.currency) {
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
      } else if (kind === "borrow") {
        input.toAccountId = selectedDestinationId;
        input.payableAccountId = person.payableAccountId;
      } else if (kind === "repayment_in") {
        if (!selectedDestinationId) {
          setError("Choose where the repayment was deposited.");
          return;
        }
        if (amountMinor > person.owedToYouMinor) {
          setError("Repayment cannot exceed the amount this person owes you.");
          return;
        }
        input.toAccountId = selectedDestinationId;
        input.receivableAccountId = person.receivableAccountId;
      } else if (kind === "repayment_out") {
        if (!selectedFundingId) {
          setError("Choose the account used for repayment.");
          return;
        }
        if (amountMinor > person.youOweMinor) {
          setError("Repayment cannot exceed the amount you owe this person.");
          return;
        }
        input.fromAccountId = selectedFundingId;
        input.payableAccountId = person.payableAccountId;
      } else {
        const outstanding = forgivenessDirection === "owed_to_me" ? person.owedToYouMinor : person.youOweMinor;
        if (amountMinor > outstanding) {
          setError("Forgiveness cannot exceed the outstanding balance.");
          return;
        }
        input.forgivenessDirection = forgivenessDirection;
        input.receivableAccountId = person.receivableAccountId;
        input.payableAccountId = person.payableAccountId;
      }
    }

    setError("");
    quickTransaction.mutate(input, { onSuccess: onClose });
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section ref={dialogRef} className="quick-sheet" role="dialog" aria-modal="true" aria-labelledby="quick-title">
        <header>
          <div><p className="eyebrow">New entry</p><h2 id="quick-title">{titleForKind(kind)}</h2></div>
          <button className="icon-button" aria-label="Close" onClick={onClose}><X /></button>
        </header>
        {quickKinds.includes(kind) ? (
          <div className="segments" aria-label="Transaction type">
            {quickKinds.map((item) => (
              <button key={item} className={kind === item ? "active" : ""} disabled={accountsQuery.isLoading} onClick={() => changeKind(item)}>
                {labelForKind(item)}
              </button>
            ))}
          </div>
        ) : (
          <div className="contextual-entry"><HandCoins /><span>{kind === "debt_forgiveness" ? "Forgiveness entry" : "Person repayment"}</span></div>
        )}
        {contextUnavailable && <p className="field-hint">{contextAccount?.name} cannot be used for {labelForKind(kind).toLowerCase()}. Choose a compatible account.</p>}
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
            <div><span>To</span><AccountSelect label="" value={selectedDestinationId} accounts={fundingAccounts} onChange={setToAccountId} hideLabel />{destinationPreview && <AccountBalanceHint account={destinationPreview} compact />}</div>
          </div>
          {isCardPayment && (
            <div className="transaction-explainer">
              <CreditCard />
              <div><b>Paying down {destinationPreview.name}</b><p>This reduces what you owe and is not counted as spending. The original purchases were already recorded as expenses.</p></div>
            </div>
          )}
          {cardCurrencyMismatch && <p className="field-hint">Pay {destinationPreview.name} from an account in {destinationPreview.currency}.</p>}
          {sourcePreview && destinationPreview && !isCardPayment && (
            <div className="transfer-preview">
              <div><small>You send</small><strong>{previewMinor === null ? "—" : formatMoney(previewMinor, sourcePreview.currency)}</strong><CurrencyBadge currency={sourcePreview.currency} /></div>
              <ArrowRight />
              <div><small>Arrives as</small><strong>{convertedPreview === null ? "—" : formatMoney(convertedPreview, destinationPreview.currency)}</strong><CurrencyBadge currency={destinationPreview.currency} /></div>
              {convertedPreview !== null && <TransferRate fromCurrency={sourcePreview.currency} toCurrency={destinationPreview.currency} rates={rates} baseCurrency={fxSnapshot?.base ?? displayCurrency} />}
              <span className="transfer-source">Display estimate in {displayCurrency} · no fee calculated</span>
            </div>
          )}
        </>}
        {usesPerson && <>
          <label className="text-field"><span>Person</span>
            <select className="select-field" value={personId} onChange={(event) => setPersonId(event.target.value)}>
              <option value="">Choose a person</option>
              {people.map((person) => <option key={person.id} value={person.id}>{person.displayName} · {person.currency}</option>)}
            </select>
          </label>
          {kind === "debt_forgiveness" && <>
            <div className="transaction-explainer">
              <HandCoins />
              <div><b>Clear part of this balance</b><p>No cash moves. Legi records a Debt Forgiveness category and reduces the person’s receivable or payable.</p></div>
            </div>
            <label className="text-field"><span>Balance to forgive</span>
              <select className="select-field" value={forgivenessDirection} onChange={(event) => setForgivenessDirection(event.target.value as typeof forgivenessDirection)}>
                <option value="owed_to_me">They owe me</option>
                <option value="i_owe">I owe them</option>
              </select>
            </label>
          </>}
          {kind !== "debt_forgiveness" && <>
            <AccountSelect
              label={kind === "lend" ? "Lend from" : kind === "borrow" ? "Received into" : kind === "repayment_in" ? "Deposit repayment into" : "Repay from"}
              value={kind === "lend" || kind === "repayment_out" ? selectedFundingId : selectedDestinationId}
              accounts={personAssetAccounts}
              onChange={kind === "lend" || kind === "repayment_out" ? setFromAccountId : setToAccountId}
            />
            {(kind === "lend" || kind === "repayment_out" ? sourcePreview : destinationPreview) && (
              <AccountBalanceHint account={(kind === "lend" || kind === "repayment_out" ? sourcePreview : destinationPreview)!} />
            )}
          </>}
        </>}
        {kind === "lend" && <LoanTermsFields
          dueOn={loanDueOn}
          chargeType={loanChargeType}
          interestRate={loanInterestRate}
          fee={loanFee}
          currency={sourcePreview?.currency ?? "USD"}
          onDueOnChange={setLoanDueOn}
          onChargeTypeChange={setLoanChargeType}
          onInterestRateChange={setLoanInterestRate}
          onFeeChange={setLoanFee}
        />}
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
        <button className="save-button" disabled={quickTransaction.isPending || accountsQuery.isLoading || (usesPerson && peopleQuery.isLoading)} onClick={save}>
          {quickTransaction.isPending
            ? "Saving…"
            : isCardPayment
              ? "Record card payment"
              : kind === "transfer"
              ? "Transfer money"
              : kind === "income"
                ? "Record income"
                : kind === "expense"
                  ? "Record payment"
                  : kind === "repayment_in" || kind === "repayment_out"
                    ? "Record repayment"
                    : kind === "debt_forgiveness"
                      ? "Forgive debt"
                  : "Save"}
        </button>
      </section>
    </div>
  );
}
