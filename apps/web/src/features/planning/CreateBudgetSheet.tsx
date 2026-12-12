import { useState } from "react";
import { X } from "lucide-react";
import { currencySymbol, majorToMinor } from "../../lib/currency";
import { useAccounts } from "../accounts/hooks/use-accounts";
import { localISODate, useCreateBudget } from "./hooks/use-planning";

export function CreateBudgetSheet({ ledgerId, onClose }: { ledgerId: string; onClose: () => void }) {
  const accountsQuery = useAccounts(ledgerId);
  const createBudget = useCreateBudget(ledgerId);
  const [categoryAccountId, setCategoryAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [startsOn, setStartsOn] = useState(localISODate());
  const [error, setError] = useState("");
  const categories = (accountsQuery.data ?? []).filter((account) =>
    account.type === "expense"
    && account.parentId !== null
    && account.personId === null
    && account.archivedAt === null,
  );
  const selected = categories.find((account) => account.id === categoryAccountId)
    ?? categories.find((account) => account.name === "Groceries")
    ?? categories[0];

  async function save(): Promise<void> {
    if (!selected) {
      setError("Add an expense category first.");
      return;
    }
    const amountMinor = majorToMinor(Number(amount), selected.currency);
    if (amountMinor === null || amountMinor <= 0) {
      setError("Enter a valid monthly limit.");
      return;
    }
    setError("");
    try {
      await createBudget.mutateAsync({
        categoryAccountId: selected.id,
        amountMinor,
        currency: selected.currency,
        startsOn,
      });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add budget.");
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="quick-sheet planning-sheet" role="dialog" aria-modal="true" aria-labelledby="budget-title">
        <header><div><p className="eyebrow">Monthly guardrail</p><h2 id="budget-title">Add a budget</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
        <label className="text-field"><span>Category</span>
          <select className="select-field" value={selected?.id ?? ""} onChange={(event) => setCategoryAccountId(event.target.value)}>
            {categories.map((account) => <option key={account.id} value={account.id}>{account.name} · {account.currency}</option>)}
          </select>
        </label>
        <label className="amount-field">
          <span>Monthly limit</span>
          <div><b>{currencySymbol(selected?.currency ?? "CAD")}</b><input autoFocus aria-label="Monthly limit" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.00" /></div>
        </label>
        <label className="text-field"><span>Starts</span><input type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} /></label>
        <p className="helper-text">Spending already recorded in this category is included immediately. The limit repeats monthly.</p>
        {accountsQuery.error && <p className="form-error" role="alert">Could not load categories: {accountsQuery.error.message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={createBudget.isPending || accountsQuery.isLoading} onClick={() => void save()}>
          {createBudget.isPending ? "Saving…" : "Add monthly budget"}
        </button>
      </section>
    </div>
  );
}
