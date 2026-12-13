import type { Account } from "../../app/api";
import { formatMoney } from "../../lib/currency";

export function AccountSelect({
  label,
  value,
  accounts,
  onChange,
  hideLabel = false,
  placeholder = "Choose an account",
}: {
  label: string;
  value: string;
  accounts: Account[];
  onChange: (id: string) => void;
  hideLabel?: boolean;
  placeholder?: string;
}) {
  return (
    <label className={`text-field ${hideLabel ? "compact-field" : ""}`}>
      {!hideLabel && <span>{label}</span>}
      <select className="select-field" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{placeholder}</option>
        {accounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {account.currency}</option>)}
      </select>
    </label>
  );
}

export function AccountBalanceHint({
  account,
  compact = false,
}: {
  account: Account;
  compact?: boolean;
}) {
  return (
    <span className={`selected-account-balance ${compact ? "compact" : ""}`}>
      <span>{account.type === "liability" ? "Current owed" : "Current balance"}</span>
      <strong>{formatMoney(account.balanceMinor, account.currency)}</strong>
    </span>
  );
}
