import { useId } from "react";
import { Trash2, X } from "lucide-react";
import { useDialog } from "../hooks/use-dialog";

export function ConfirmSheet({
  eyebrow = "Please confirm",
  title,
  message,
  confirmLabel,
  pendingLabel,
  pending = false,
  onConfirm,
  onCancel,
}: {
  eyebrow?: string;
  title: string;
  message: string;
  confirmLabel: string;
  pendingLabel: string;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const dialogRef = useDialog<HTMLElement>(onCancel);

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <section ref={dialogRef} className="quick-sheet confirm-sheet" role="alertdialog" aria-modal="true" aria-labelledby={titleId}>
        <header><div><p className="eyebrow">{eyebrow}</p><h2 id={titleId}>{title}</h2></div><button className="icon-button" aria-label="Close" onClick={onCancel}><X /></button></header>
        <p className="helper-text confirm-message">{message}</p>
        <button className="save-button reverse-save" disabled={pending} onClick={onConfirm} autoFocus>
          <Trash2 /> {pending ? pendingLabel : confirmLabel}
        </button>
        <button className="link-button confirm-cancel" disabled={pending} onClick={onCancel}>Cancel</button>
      </section>
    </div>
  );
}
