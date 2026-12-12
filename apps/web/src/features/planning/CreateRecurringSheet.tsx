import { useState } from "react";
import { X } from "lucide-react";
import type { RecurringCadence } from "@legi/shared";
import type { Account } from "../../app/api";
import { currencySymbol, majorToMinor } from "../../lib/currency";
import { useAccounts } from "../accounts/hooks/use-accounts";
import { localISODate, useCreateRecurringPayment } from "./hooks/use-planning";

export function CreateRecurringSheet({ ledgerId, onClose }: { ledgerId: string; onClose: () => void }) {
  const accountsQuery = useAccounts(ledgerId);
  const createRecurring = useCreateRecurringPayment(ledgerId);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [cadence, setCadence] = useState<RecurringCadence>("monthly");
  const [nextDueOn, setNextDueOn] = useState(localISODate());
  const [endOn, setEndOn] = useState("");
  const [categoryAccountId, setCategoryAccountId] = useState("");
  const [fundingAccountId, setFundingAccountId] = useState("");
  const [autoPost, setAutoPost] = useState(false);
  const [error, setError] = useState("");

  const accounts = accountsQuery.data ?? [];
  const categories = accountOptions(accounts, ["expense"]);
  const selectedCategory = categories.find((account) => account.id === categoryAccountId)
    ?? categories.find((account) => account.name === "Housing")
    ?? categories[0];
  const fundingAccounts = accountOptions(accounts, ["asset", "liability"])
    .filter((account) => account.currency === selectedCategory?.currency);
  const selectedFunding = fundingAccounts.find((account) => account.id === fundingAccountId)
    ?? fundingAccounts.find((account) => account.name === "Chequing")
    ?? fundingAccounts[0];

  async function save(): Promise<void> {
    if (!selectedCategory || !selectedFunding) {
      setError("Add an expense category and payment account first.");
      return;
    }
    const parsed = Number(amount);
    const amountMinor = majorToMinor(parsed, selectedCategory.currency);
    if (!description.trim()) {
      setError("Add a name, such as Rent or Hydro.");
      return;
    }
    if (amountMinor === null || amountMinor <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }
    setError("");
    try {
      await createRecurring.mutateAsync({
        description: description.trim(),
        amountMinor,
        currency: selectedCategory.currency,
        cadence,
        nextDueOn,
        ...(endOn ? { endOn } : {}),
        categoryAccountId: selectedCategory.id,
        fundingAccountId: selectedFunding.id,
        autoPost,
      });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add recurring payment.");
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="quick-sheet planning-sheet" role="dialog" aria-modal="true" aria-labelledby="recurring-title">
        <header><div><p className="eyebrow">Scheduled expense</p><h2 id="recurring-title">Add recurring payment</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
        <label className="text-field"><span>Name</span><input autoFocus value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Rent, hydro, phone…" /></label>
        <label className="amount-field">
          <span>Amount</span>
          <div><b>{currencySymbol(selectedCategory?.currency ?? "CAD")}</b><input aria-label="Amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.00" /></div>
        </label>
        <div className="planning-form-grid">
          <label className="text-field"><span>Repeats</span>
            <select className="select-field" value={cadence} onChange={(event) => setCadence(event.target.value as RecurringCadence)}>
              <option value="monthly">Monthly</option><option value="weekly">Weekly</option>
              <option value="biweekly">Every 2 weeks</option><option value="yearly">Yearly</option>
            </select>
          </label>
          <label className="text-field"><span>Next due</span><input type="date" value={nextDueOn} onChange={(event) => setNextDueOn(event.target.value)} /></label>
        </div>
        <AccountField label="Category" value={selectedCategory?.id ?? ""} accounts={categories} onChange={setCategoryAccountId} />
        <AccountField label="Pay from" value={selectedFunding?.id ?? ""} accounts={fundingAccounts} onChange={setFundingAccountId} />
        <label className="text-field"><span>End date (optional)</span><input type="date" value={endOn} min={nextDueOn} onChange={(event) => setEndOn(event.target.value)} /></label>
        <label className="toggle-field">
          <span><b>Post automatically</b><small>Record each payment on its due date. You can still change or remove it later.</small></span>
          <input type="checkbox" checked={autoPost} onChange={(event) => setAutoPost(event.target.checked)} />
        </label>
        {accountsQuery.error && <p className="form-error" role="alert">Could not load accounts: {accountsQuery.error.message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={createRecurring.isPending || accountsQuery.isLoading} onClick={() => void save()}>
          {createRecurring.isPending ? "Saving…" : "Add recurring payment"}
        </button>
      </section>
    </div>
  );
}

function accountOptions(accounts: readonly Account[], types: readonly string[]): Account[] {
  return accounts.filter((account) =>
    types.includes(account.type)
    && account.parentId !== null
    && account.personId === null
    && account.archivedAt === null
    && !["Payables", "Receivables", "Currency Exchange"].includes(account.name),
  );
}

function AccountField({ label, value, accounts, onChange }: {
  label: string;
  value: string;
  accounts: Account[];
  onChange: (id: string) => void;
}) {
  return (
    <label className="text-field"><span>{label}</span>
      <select className="select-field" value={value} onChange={(event) => onChange(event.target.value)}>
        {accounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {account.currency}</option>)}
      </select>
    </label>
  );
}
