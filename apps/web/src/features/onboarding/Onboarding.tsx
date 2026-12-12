import { useState } from "react";
import { BrandMark, ThemeToggle } from "../../components/brand";
import { useToast } from "../../components/toast/ToastProvider";
import { useAccounts } from "../accounts/hooks/use-accounts";
import { useQuickTransaction } from "../quick-add/hooks/use-quick-transaction";
import { majorToMinor } from "../../lib/currency";
import type { Theme } from "../../lib/theme";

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
  const [balances, setBalances] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const accounts = useAccounts(ledgerId);
  const quickTransaction = useQuickTransaction(ledgerId, { notifyOnSuccess: false });
  const toast = useToast();

  async function continueSetup(): Promise<void> {
    if (step === 1) {
      setError("");
      try {
        for (const [accountName, amountText] of Object.entries(balances)) {
          if (!amountText.trim()) continue;
          const account = accounts.data?.find((item) => item.name === accountName && item.isSystem);
          if (!account) throw new Error(`${accountName} account is unavailable.`);
          const amountMinor = majorToMinor(Number(amountText), account.currency);
          if (amountMinor === null) {
            throw new Error(`Enter a valid ${accountName} starting balance.`);
          }
          if (amountMinor === 0) continue;
          await quickTransaction.mutateAsync({
            kind: "opening_balance",
            accountId: account.id,
            occurredOn: new Date().toISOString().slice(0, 10),
            description: `${accountName} starting balance`,
            amountMinor: Math.abs(amountMinor),
            currency: account.currency,
          });
        }
        toast.success("Starting balances saved");
        setStep(2);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to save starting balances.");
      }
      return;
    }
    if (step < 3) setStep(step + 1);
    else onDone(true);
  }

  return (
    <main className="auth-screen onboarding-screen">
      <div className="onboarding-topbar"><span className="wordmark"><BrandMark compact /><span>Legi</span></span><ThemeToggle theme={theme} onToggle={onToggleTheme} /></div>
      <section className="auth-card onboarding-card">
        <p className="eyebrow">Step {step} of 3</p>
        <h1>{step === 1 ? "Where is your money?" : step === 2 ? "Does anyone owe you money?" : "You are ready."}</h1>
        {step === 1 && <div className="onboarding-accounts">
          {["Chequing", "Savings", "Cash", "Credit Card"].map((accountName) => (
            <label key={accountName}><span>{accountName}</span><input aria-label={`${accountName} starting balance`} inputMode="decimal" value={balances[accountName] ?? ""} onChange={(event) => setBalances({ ...balances, [accountName]: event.target.value })} placeholder="$0.00" /></label>
          ))}
        </div>}
        {step === 2 && <p className="auth-tagline">Add people later, or skip this step for now.</p>}
        {step === 3 && <p className="auth-tagline">Your ledger is ready for its first expense.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="save-button" disabled={quickTransaction.isPending || accounts.isLoading} onClick={() => void continueSetup()}>
          {quickTransaction.isPending ? "Saving…" : step === 3 ? "Add my first expense" : "Continue"}
        </button>
        {step === 2 && <button className="link-button" onClick={() => setStep(3)}>Skip for now</button>}
      </section>
    </main>
  );
}
