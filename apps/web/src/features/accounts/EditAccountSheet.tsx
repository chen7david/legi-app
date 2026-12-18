import { useState } from "react";
import { Trash2, X } from "lucide-react";
import type { Account } from "../../app/api";
import { ConfirmSheet } from "../../components/confirm-sheet";
import { CurrencySelect } from "../../components/currency-select";
import { CurrencyBadge } from "../../components/money";
import { useDialog } from "../../hooks/use-dialog";
import { useArchiveAccount, useUpdateAccount } from "./hooks/use-accounts";

const protectedAccountNames = new Set(["Currency Exchange", "Opening Balances", "Payables", "Receivables"]);

const accountTypeLabels: Record<string, string> = {
  asset: "Money you have",
  liability: "Money you owe",
  expense: "Expense category",
  income: "Income category",
  equity: "Equity",
};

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
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const updateAccount = useUpdateAccount(ledgerId);
  const archiveAccount = useArchiveAccount(ledgerId);
  const dialogRef = useDialog<HTMLElement>(onClose);
  const canManage = account.personId === null && !protectedAccountNames.has(account.name);
  const isCategory = account.type === "expense" || account.type === "income";
  const noun = isCategory ? "category" : "account";

  function save(): void {
    if (!name.trim()) {
      setError(`Enter a ${noun} name.`);
      return;
    }
    setError("");
    updateAccount.mutate({ id: account.id, input: { name: name.trim(), currency } }, { onSuccess: onClose });
  }

  function remove(): void {
    archiveAccount.mutate(account.id, {
      onSuccess: onClose,
      onSettled: () => setConfirmingRemove(false),
    });
  }

  return (
    <>
      <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
        <section ref={dialogRef} className="quick-sheet account-sheet" role="dialog" aria-modal="true" aria-labelledby="account-title">
          <header><div><p className="eyebrow">Manage {noun}</p><h2 id="account-title">{account.name}</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
          <div className="account-sheet-meta">
            <span>{accountTypeLabels[account.type] ?? account.type}</span>
            <CurrencyBadge currency={account.currency} />
          </div>
          <label className="text-field"><span>{isCategory ? "Category name" : "Account name"}</span><input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder={isCategory ? "Groceries" : "Everyday account"} /></label>
          <CurrencySelect value={currency} onChange={setCurrency} />
          <p className="helper-text">Currency can be changed until this {noun} has activity. After that, remove and recreate the {noun} if the currency is wrong.</p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="save-button" disabled={updateAccount.isPending || !canManage} onClick={save}>
            {updateAccount.isPending ? "Saving…" : `Save ${noun}`}
          </button>
          {canManage && (
            <button className="danger-text-button" disabled={archiveAccount.isPending} onClick={() => setConfirmingRemove(true)}>
              <Trash2 /> Remove unused {noun}
            </button>
          )}
        </section>
      </div>
      {confirmingRemove && <ConfirmSheet
        title={`Remove ${account.name}?`}
        message={`Only ${noun === "category" ? "categories" : "accounts"} without activity can be removed. Ledger history is never deleted.`}
        confirmLabel={`Remove ${noun}`}
        pendingLabel="Removing…"
        pending={archiveAccount.isPending}
        onConfirm={remove}
        onCancel={() => setConfirmingRemove(false)}
      />}
    </>
  );
}
