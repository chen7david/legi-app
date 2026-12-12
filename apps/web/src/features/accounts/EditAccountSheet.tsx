import { useState } from "react";
import { Trash2, X } from "lucide-react";
import type { Account } from "../../app/api";
import { CurrencySelect } from "../../components/currency-select";
import { CurrencyBadge } from "../../components/money";
import { useArchiveAccount, useUpdateAccount } from "./hooks/use-accounts";

const protectedAccountNames = new Set(["Currency Exchange", "Opening Balances", "Payables", "Receivables"]);

export function EditAccountSheet({
  ledgerId,
  account,
  onClose,
}: {
  ledgerId: string;
  account: Account;
  onClose: () => void;
}) {
  const [name, setName] = useState(account.name);
  const [currency, setCurrency] = useState(account.currency);
  const [error, setError] = useState("");
  const updateAccount = useUpdateAccount(ledgerId);
  const archiveAccount = useArchiveAccount(ledgerId);
  const canManage = account.personId === null && !protectedAccountNames.has(account.name);

  async function save(): Promise<void> {
    if (!name.trim()) {
      setError("Enter an account name.");
      return;
    }
    setError("");
    try {
      await updateAccount.mutateAsync({ id: account.id, input: { name: name.trim(), currency } });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to rename this account.");
    }
  }

  async function remove(): Promise<void> {
    if (!window.confirm(`Remove ${account.name}? Accounts with activity cannot be removed.`)) return;
    setError("");
    try {
      await archiveAccount.mutateAsync(account.id);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to remove this account.");
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="quick-sheet account-sheet" role="dialog" aria-modal="true" aria-labelledby="account-title">
        <header><div><p className="eyebrow">Manage account</p><h2 id="account-title">{account.name}</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
        <div className="account-sheet-meta">
          <span>{account.type === "asset" ? "Money you have" : "Money you owe"}</span>
          <CurrencyBadge currency={account.currency} />
        </div>
        <label className="text-field"><span>Account name</span><input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Everyday account" /></label>
        <CurrencySelect value={currency} onChange={setCurrency} />
        <p className="helper-text">Currency can be changed until this account has activity. After that, remove and recreate the account if the currency is wrong.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={updateAccount.isPending || !canManage} onClick={() => void save()}>
          {updateAccount.isPending ? "Saving…" : "Save account"}
        </button>
        {canManage && (
          <button className="danger-text-button" disabled={archiveAccount.isPending} onClick={() => void remove()}>
            <Trash2 /> {archiveAccount.isPending ? "Removing…" : "Remove unused account"}
          </button>
        )}
      </section>
    </div>
  );
}
