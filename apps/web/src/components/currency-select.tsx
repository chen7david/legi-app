import { currencyOptions } from "../lib/currency";

export function CurrencySelect({ value, onChange }: { value: string; onChange: (currency: string) => void }) {
  return (
    <label className="text-field">
      <span>Currency</span>
      <select className="select-field" value={value} onChange={(event) => onChange(event.target.value)}>
        {currencyOptions().map((option) => (
          <option key={option.code} value={option.code}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}
