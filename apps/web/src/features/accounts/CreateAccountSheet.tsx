import { useState } from "react";
import { X } from "lucide-react";
import { CurrencyAmountInput } from "../../components/currency-amount-input";
import { CurrencySelect } from "../../components/currency-select";
import { majorToMinor } from "../../lib/currency";
import { useAccounts, useCreateAccount } from "./hooks/use-accounts";

export function CreateAccountSheet({
  ledgerId,
  initialType = "asset",
  lockType = false,
  onClose,
}: {
  ledgerId: string;
  initialType?: "asset" | "liability" | "income" | "expense";
  lockType?: boolean;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<"asset" | "liability" | "income" | "expense">(initialType);
  const [currency, setCurrency] = useState("USD");
  const [openingBalance, setOpeningBalance] = useState("");
  const [error, setError] = useState("");
  const accounts = useAccounts(ledgerId);
  const createAccount = useCreateAccount(ledgerId);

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

    setError("");
    try {
      await createAccount.mutateAsync({
        name: name.trim(),
        type,
        currency,
        parentId: parent.id,
        ...(amountMinor === undefined || amountMinor === 0 ? {} : { openingBalanceMinor: amountMinor }),
      });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create account.");
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="quick-sheet" role="dialog" aria-modal="true" aria-labelledby="account-title">
        <header><div><p className="eyebrow">{lockType ? "New category" : "New account"}</p><h2 id="account-title">{lockType ? "Classify your activity" : "Bring it into view"}</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
        <label className="text-field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} autoFocus placeholder="Everyday account" /></label>
        {!lockType && <label className="text-field"><span>Type</span>
          <select className="select-field" value={type} onChange={(event) => {
            const value = event.target.value;
            if (value === "asset" || value === "liability" || value === "income" || value === "expense") setType(value);
          }}>
            <option value="asset">Asset</option><option value="liability">Liability</option><option value="income">Income</option><option value="expense">Expense</option>
          </select>
        </label>}
        <CurrencySelect value={currency} onChange={setCurrency} />
        {(type === "asset" || type === "liability") && <CurrencyAmountInput
          currency={currency}
          value={openingBalance}
          onChange={setOpeningBalance}
          label="Opening balance (optional)"
        />}
        {accounts.error && <p className="form-error" role="alert">Could not load account groups: {accounts.error.message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={createAccount.isPending || accounts.isLoading} onClick={() => void save()}>{createAccount.isPending ? "Saving…" : "Create account"}</button>
      </section>
    </div>
  );
}
