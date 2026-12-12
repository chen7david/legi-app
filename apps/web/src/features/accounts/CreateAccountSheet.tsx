import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { api } from "../../app/api";
import { CurrencySelect } from "../../components/currency-select";
import { majorToMinor } from "../../lib/currency";

export function CreateAccountSheet({ ledgerId, onClose }: { ledgerId: string; onClose: () => void }) {
  const [name, setName] = useState("");
  const [type, setType] = useState<"asset" | "liability" | "income" | "expense">("asset");
  const [currency, setCurrency] = useState("CAD");
  const [openingBalance, setOpeningBalance] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const accounts = useQuery({ queryKey: ["accounts", ledgerId], queryFn: () => api.accounts(ledgerId) });
  const queryClient = useQueryClient();

  async function save(): Promise<void> {
    const parent = accounts.data?.find((account) => account.parentId === null && account.type === type);
    if (!name.trim() || !parent) {
      setError(!name.trim() ? "Enter an account name." : "The account group is unavailable.");
      return;
    }
    const parsedOpeningBalance = openingBalance.trim() ? Number(openingBalance) : undefined;
    const amountMinor = parsedOpeningBalance === undefined ? undefined : majorToMinor(parsedOpeningBalance, currency);
    if (amountMinor === null) {
      setError("Enter a valid opening balance.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await api.createAccount(ledgerId, {
        name: name.trim(),
        type,
        currency,
        parentId: parent.id,
        ...(amountMinor === undefined || amountMinor === 0 ? {} : { openingBalanceMinor: amountMinor }),
      });
      await queryClient.invalidateQueries();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create account.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="quick-sheet" role="dialog" aria-modal="true" aria-labelledby="account-title">
        <header><div><p className="eyebrow">New account</p><h2 id="account-title">Bring it into view</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
        <label className="text-field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} autoFocus placeholder="Everyday account" /></label>
        <label className="text-field"><span>Type</span>
          <select className="select-field" value={type} onChange={(event) => {
            const value = event.target.value;
            if (value === "asset" || value === "liability" || value === "income" || value === "expense") setType(value);
          }}>
            <option value="asset">Asset</option><option value="liability">Liability</option><option value="income">Income</option><option value="expense">Expense</option>
          </select>
        </label>
        <CurrencySelect value={currency} onChange={setCurrency} />
        {(type === "asset" || type === "liability") && <label className="text-field"><span>Opening balance (optional)</span><input inputMode="decimal" value={openingBalance} onChange={(event) => setOpeningBalance(event.target.value)} placeholder="0.00" /></label>}
        {accounts.error && <p className="form-error" role="alert">Could not load account groups: {accounts.error.message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={saving || accounts.isLoading} onClick={() => void save()}>{saving ? "Saving…" : "Create account"}</button>
      </section>
    </div>
  );
}
