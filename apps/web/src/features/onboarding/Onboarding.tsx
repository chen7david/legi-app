import { useState } from "react";
import { Plus, Trash2, WalletCards } from "lucide-react";
import { BrandMark, ThemeToggle } from "../../components/brand";
import { CurrencyAmountInput } from "../../components/currency-amount-input";
import { useAccounts, useCreateAccount } from "../accounts/hooks/use-accounts";
import { currencyOptions, majorToMinor } from "../../lib/currency";
import type { Theme } from "../../lib/theme";

type AccountDraft = {
  key: number;
  name: string;
  type: "asset" | "liability";
  currency: string;
  balance: string;
};

export function Onboarding({
  ledgerId,
  theme,
  onToggleTheme,
  onDone,
}: {
  ledgerId: string;
  theme: Theme;
  onToggleTheme: () => void;
  onDone: (openQuickAdd?: boolean) => void;
}) {
  const [step, setStep] = useState(1);
  const [drafts, setDrafts] = useState<AccountDraft[]>([
    { key: 1, name: "", type: "asset", currency: "USD", balance: "" },
  ]);
  const [createdKeys, setCreatedKeys] = useState<Set<number>>(new Set());
  const [error, setError] = useState("");
  const accounts = useAccounts(ledgerId);
  const createAccount = useCreateAccount(ledgerId);

  async function continueSetup(): Promise<void> {
    if (step === 1) {
      setError("");
      const selected = drafts.filter((draft) => draft.name.trim());
      if (!selected.length) {
        setError("Add at least one account you want to track.");
        return;
      }
      try {
        for (const draft of selected.filter((item) => !createdKeys.has(item.key))) {
          const parent = accounts.data?.find((account) =>
            account.parentId === null && account.type === draft.type,
          );
          if (!parent) throw new Error("The account group is unavailable.");
          const amountMinor = draft.balance.trim()
            ? majorToMinor(Number(draft.balance), draft.currency)
            : undefined;
          if (amountMinor === null) {
            throw new Error(`Enter a valid starting balance for ${draft.name}.`);
          }
          await createAccount.mutateAsync({
            name: draft.name.trim(),
            type: draft.type,
            currency: draft.currency,
            parentId: parent.id,
            ...(amountMinor === undefined || amountMinor === 0 ? {} : { openingBalanceMinor: amountMinor }),
          });
          setCreatedKeys((current) => new Set(current).add(draft.key));
        }
        setStep(2);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to create your accounts.");
      }
      return;
    }
    if (step < 3) setStep(step + 1);
    else onDone(true);
  }

  return (
    <main className="auth-screen onboarding-screen">
      <div className="onboarding-topbar"><span className="wordmark"><BrandMark compact /><span>Legi</span></span><ThemeToggle theme={theme} onToggle={onToggleTheme} /></div>
      <section className="auth-card onboarding-card onboarding-v2">
        <p className="eyebrow">Step {step} of 3</p>
        <h1>{step === 1 ? "Where is your money?" : step === 2 ? "Does anyone owe you money?" : "You are ready."}</h1>
        {step === 1 && <>
          <div className="onboarding-intro"><WalletCards /><p>Start with one account and add as many as you need. You decide what to call them.</p></div>
          <div className="account-builder">
            {drafts.map((draft, index) => (
              <div className="account-builder-row" key={draft.key}>
                <div className="account-builder-fields">
                  <label><span>Account {index + 1}</span><input autoFocus={index === 0} value={draft.name} onChange={(event) => updateDraft(draft.key, { name: event.target.value })} placeholder="e.g. Main chequing" /></label>
                  <label><span>Type</span>
                    <select value={draft.type} onChange={(event) => updateDraft(draft.key, { type: event.target.value as AccountDraft["type"] })}>
                      <option value="asset">Money I have</option>
                      <option value="liability">Money I owe</option>
                    </select>
                  </label>
                  <label><span>Currency</span>
                    <select value={draft.currency} onChange={(event) => updateDraft(draft.key, { currency: event.target.value, balance: "" })}>
                      {currencyOptions().map((option) => <option key={option.code} value={option.code}>{option.code}</option>)}
                    </select>
                  </label>
                  <CurrencyAmountInput
                    currency={draft.currency}
                    value={draft.balance}
                    onChange={(balance) => updateDraft(draft.key, { balance })}
                    label="Starting balance"
                    ariaLabel={`Starting balance for account ${index + 1}`}
                  />
                </div>
                {drafts.length > 1 && <button className="subtle-icon-button" aria-label={`Remove account ${index + 1}`} onClick={() => removeDraft(draft.key)}><Trash2 /></button>}
              </div>
            ))}
          </div>
          <button className="add-account-row" onClick={addDraft}><Plus /> Add another account</button>
        </>}
        {step === 2 && <p className="auth-tagline">Add people later, or skip this step for now.</p>}
        {step === 3 && <p className="auth-tagline">Your ledger is ready for its first payment.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={createAccount.isPending || accounts.isLoading} onClick={() => void continueSetup()}>
          {createAccount.isPending ? "Creating accounts…" : step === 3 ? "Record first payment" : step === 1 ? "Create accounts and continue" : "Continue"}
        </button>
        {step === 2 && <button className="link-button" onClick={() => setStep(3)}>Skip for now</button>}
      </section>
    </main>
  );

  function addDraft(): void {
    setDrafts((current) => [...current, { key: Date.now(), name: "", type: "asset", currency: "USD", balance: "" }]);
  }

  function removeDraft(key: number): void {
    setDrafts((current) => current.filter((draft) => draft.key !== key));
  }

  function updateDraft(key: number, patch: Partial<AccountDraft>): void {
    setDrafts((current) => current.map((draft) => draft.key === key ? { ...draft, ...patch } : draft));
  }
}
