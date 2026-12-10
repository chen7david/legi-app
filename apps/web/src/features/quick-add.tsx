import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { api, type Account } from "../app/api";
import type { QuickTransactionInput } from "@legi/shared";

type QuickKind = Extract<QuickTransactionInput["kind"], "expense" | "income" | "transfer" | "lend" | "borrow">;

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

function accountOptions(accounts: readonly Account[], types: readonly string[]): Account[] {
  return accounts.filter((account) =>
    types.includes(account.type)
    && account.parentId !== null
    && account.personId === null
    && account.archivedAt === null,
  );
}

export function QuickAdd({ ledgerId, onClose }: { ledgerId: string; onClose: () => void }) {
  const [kind, setKind] = useState<QuickKind>("expense");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [fromAccountId, setFromAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [categoryAccountId, setCategoryAccountId] = useState("");
  const [incomeAccountId, setIncomeAccountId] = useState("");
  const [personId, setPersonId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const accountsQuery = useQuery({
    queryKey: ["accounts", ledgerId],
    queryFn: () => api.accounts(ledgerId),
  });
  const peopleQuery = useQuery({
    queryKey: ["people", ledgerId],
    queryFn: () => api.people(ledgerId),
    enabled: kind === "lend" || kind === "borrow",
  });
  const accounts = accountsQuery.data ?? [];
  const assetAccounts = accountOptions(accounts, ["asset"])
    .filter((account) => !["Receivables", "Currency Exchange"].includes(account.name));
  const fundingAccounts = accountOptions(accounts, ["asset", "liability"])
    .filter((account) => !["Receivables", "Payables", "Currency Exchange"].includes(account.name));
  const expenseAccounts = accountOptions(accounts, ["expense"]);
  const incomeAccounts = accountOptions(accounts, ["income"]);
  const people = peopleQuery.data ?? [];
  const defaultFunding = fundingAccounts.find((account) => account.name === "Chequing") ?? assetAccounts[0];
  const selectedFundingId = fromAccountId || defaultFunding?.id || "";
  const defaultDestination = assetAccounts.find((account) => account.name === "Chequing") ?? assetAccounts[0];
  const selectedDestinationId = toAccountId || defaultDestination?.id || "";
  const defaultCategory = expenseAccounts.find((account) => account.name === "Other");
  const selectedCategoryId = categoryAccountId || defaultCategory?.id || "";
  const defaultIncome = incomeAccounts.find((account) => account.name === "Other Income") ?? incomeAccounts[0];
  const selectedIncomeId = incomeAccountId || defaultIncome?.id || "";

  async function save(): Promise<void> {
    const parsedAmount = Number(amount);
    const amountMinor = Math.round(parsedAmount * 100);
    if (!Number.isFinite(parsedAmount) || !Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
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

    const input: QuickTransactionInput = {
      kind,
      occurredOn: new Date().toISOString().slice(0, 10),
      description: description.trim() || defaultDescription(kind),
      amountMinor,
      currency: currencyAccount.currency,
    };

    if (kind === "expense") {
      if (!selectedCategoryId) {
        setError("Choose an expense category.");
        return;
      }
      input.expenseAccountId = selectedCategoryId;
      input.fromAccountId = selectedFundingId;
    } else if (kind === "income") {
      if (!selectedIncomeId || !selectedDestinationId) {
        setError("Choose an income source and destination account.");
        return;
      }
      input.incomeAccountId = selectedIncomeId;
      input.toAccountId = selectedDestinationId;
    } else if (kind === "transfer") {
      if (!selectedFundingId || !selectedDestinationId || selectedFundingId === selectedDestinationId) {
        setError("Choose two different accounts for the transfer.");
        return;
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
      } else {
        input.toAccountId = selectedDestinationId;
        input.payableAccountId = person.payableAccountId;
      }
    }

    setSaving(true);
    setError("");
    try {
      await api.quickTransaction(ledgerId, input);
      await queryClient.invalidateQueries();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="quick-sheet" role="dialog" aria-modal="true" aria-labelledby="quick-title">
        <header>
          <h2 id="quick-title">Add money</h2>
          <button className="icon-button" aria-label="Close" onClick={onClose}><X /></button>
        </header>
        <div className="segments" aria-label="Transaction type">
          {quickKinds.map((item) => (
            <button key={item} className={kind === item ? "active" : ""} onClick={() => setKind(item)}>
              {labelForKind(item)}
            </button>
          ))}
        </div>
        <label className="amount-field">
          <span>Amount</span>
          <div><b>$</b><input aria-label="Amount" inputMode="decimal" autoFocus value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.00" /></div>
        </label>
        {kind === "expense" && <>
          <AccountSelect label="Category" value={selectedCategoryId} accounts={expenseAccounts} onChange={setCategoryAccountId} />
          <AccountSelect label="Paid from" value={selectedFundingId} accounts={fundingAccounts} onChange={setFromAccountId} />
        </>}
        {kind === "income" && <>
          <AccountSelect label="Income source" value={selectedIncomeId} accounts={incomeAccounts} onChange={setIncomeAccountId} />
          <AccountSelect label="Received into" value={selectedDestinationId} accounts={assetAccounts} onChange={setToAccountId} />
        </>}
        {kind === "transfer" && <>
          <AccountSelect label="From" value={selectedFundingId} accounts={assetAccounts} onChange={setFromAccountId} />
          <AccountSelect label="To" value={selectedDestinationId} accounts={assetAccounts} onChange={setToAccountId} />
        </>}
        {(kind === "lend" || kind === "borrow") && <>
          <label className="text-field"><span>Person</span>
            <select className="select-field" value={personId} onChange={(event) => setPersonId(event.target.value)}>
              <option value="">Choose a person</option>
              {people.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}
            </select>
          </label>
          <AccountSelect
            label={kind === "lend" ? "Lend from" : "Received into"}
            value={kind === "lend" ? selectedFundingId : selectedDestinationId}
            accounts={assetAccounts}
            onChange={kind === "lend" ? setFromAccountId : setToAccountId}
          />
        </>}
        <label className="text-field">
          <span>Note</span>
          <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What was it for?" />
        </label>
        {accountsQuery.error && <p className="form-error" role="alert">Could not load accounts: {accountsQuery.error.message}</p>}
        {peopleQuery.error && <p className="form-error" role="alert">Could not load people: {peopleQuery.error.message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={saving || accountsQuery.isLoading || ((kind === "lend" || kind === "borrow") && peopleQuery.isLoading)} onClick={() => void save()}>
          {saving ? "Saving…" : "Save"}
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
}: {
  label: string;
  value: string;
  accounts: Account[];
  onChange: (id: string) => void;
}) {
  return (
    <label className="text-field">
      <span>{label}</span>
      <select className="select-field" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Choose an account</option>
        {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
      </select>
    </label>
  );
}
