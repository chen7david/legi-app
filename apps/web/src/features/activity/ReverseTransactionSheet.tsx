import { useState } from "react";
import { RotateCcw, X } from "lucide-react";
import type { Transaction } from "../../app/api";
import { useDialog } from "../../hooks/use-dialog";
import { useReverseTransaction } from "./hooks/use-reverse-transaction";

export function ReverseTransactionSheet({
  ledgerId,
  transaction,
  onClose,
}: {
  ledgerId: string;
  transaction: Transaction;
  onClose: () => void;
}) {
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const reverseTransaction = useReverseTransaction(ledgerId);
  const dialogRef = useDialog<HTMLElement>(onClose);

  function submit(): void {
    if (notes.trim().length < 3) {
      setError("Add a short reason for reversing this transaction.");
      return;
    }
    setError("");
    reverseTransaction.mutate({ id: transaction.id, notes: notes.trim() }, { onSuccess: onClose });
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section ref={dialogRef} className="quick-sheet reversal-sheet" role="dialog" aria-modal="true" aria-labelledby="reverse-title">
        <header><div><p className="eyebrow">Audit correction</p><h2 id="reverse-title">Reverse transaction</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
        <div className="reversal-summary">
          <span className="icon-disc"><RotateCcw /></span>
          <span><b>{transaction.description}</b><small>{transaction.occurredOn} · Original entry remains in history</small></span>
        </div>
        <label className="text-field">
          <span>Reason for reversal</span>
          <textarea
            autoFocus
            rows={4}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Example: Duplicate transfer entered by mistake"
          />
        </label>
        <p className="helper-text">Legi will post balanced opposite entries. The original and this note remain in the audit trail.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button reverse-save" disabled={reverseTransaction.isPending} onClick={submit}>
          <RotateCcw /> {reverseTransaction.isPending ? "Reversing…" : "Reverse transaction"}
        </button>
      </section>
    </div>
  );
}
