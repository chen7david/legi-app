import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { api } from "../../app/api";
import { CurrencySelect } from "../../components/currency-select";

export function CreatePersonSheet({ ledgerId, onClose }: { ledgerId: string; onClose: () => void }) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [currency, setCurrency] = useState("CAD");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  async function save(): Promise<void> {
    if (!displayName.trim()) {
      setError("Enter a name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api.createPerson(ledgerId, {
        displayName: displayName.trim(),
        currency,
        ...(email.trim() ? { email: email.trim() } : {}),
      });
      await queryClient.invalidateQueries();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add person.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="quick-sheet" role="dialog" aria-modal="true" aria-labelledby="person-title">
        <header><div><p className="eyebrow">Shared money</p><h2 id="person-title">Add person</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X /></button></header>
        <label className="text-field"><span>Name</span><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} autoFocus placeholder="Their name" /></label>
        <label className="text-field"><span>Email (optional)</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" /></label>
        <CurrencySelect value={currency} onChange={setCurrency} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Add person"}</button>
      </section>
    </div>
  );
}
