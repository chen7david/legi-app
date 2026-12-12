import { useState } from "react";
import { currencyDigits, currencySymbol } from "../lib/currency";

export function CurrencyAmountInput({
  currency,
  value,
  onChange,
  label,
  ariaLabel,
  autoFocus = false,
  variant = "field",
  placeholder = "0.00",
}: {
  currency: string;
  value: string;
  onChange: (value: string) => void;
  label?: string;
  ariaLabel?: string;
  autoFocus?: boolean;
  variant?: "field" | "hero";
  placeholder?: string;
}) {
  const [focused, setFocused] = useState(false);
  const digits = currencyDigits(currency);
  const displayValue = focused ? value : formatCurrencyInput(value, currency);

  return (
    <label className={`currency-amount ${variant === "hero" ? "currency-amount-hero" : ""}`}>
      {label && <span className="currency-amount-label">{label}</span>}
      <div className="currency-amount-control">
        <b aria-hidden="true">{currencySymbol(currency)}</b>
        <input
          aria-label={ariaLabel ?? label ?? "Amount"}
          autoFocus={autoFocus}
          inputMode="decimal"
          value={displayValue}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onChange(normalizeCurrencyInput(value, currency));
          }}
          onChange={(event) => onChange(normalizeCurrencyInput(event.target.value, currency))}
          placeholder={digits > 0 ? placeholder : "0"}
        />
        <span className="currency-amount-code">{currency}</span>
      </div>
    </label>
  );
}

export function normalizeCurrencyInput(value: string, currency: string): string {
  const fractionDigits = currencyDigits(currency);
  let cleaned = value
    .trim()
    .replace(/[^\d.,]/g, "")
    .replace(/\u00a0/g, "");
  if (!cleaned) return "";

  if (cleaned.includes(".")) {
    cleaned = cleaned.replaceAll(",", "");
  } else if (cleaned.includes(",")) {
    const commaParts = cleaned.split(",");
    const isDecimalComma = commaParts.length === 2
      && commaParts[1]!.length > 0
      && commaParts[1]!.length <= fractionDigits;
    cleaned = isDecimalComma ? commaParts.join(".") : cleaned.replaceAll(",", "");
  }

  const firstDecimal = cleaned.indexOf(".");
  const integerSource = firstDecimal >= 0 ? cleaned.slice(0, firstDecimal) : cleaned;
  const fractionSource = firstDecimal >= 0 ? cleaned.slice(firstDecimal + 1).replaceAll(".", "") : "";
  const integerPart = (integerSource.replace(/^0+(?=\d)/, "") || (firstDecimal >= 0 ? "0" : "")).slice(0, 15);
  if (fractionDigits === 0) return integerPart;
  if (firstDecimal < 0) return integerPart;
  return `${integerPart}.${fractionSource.slice(0, fractionDigits)}`;
}

export function formatCurrencyInput(value: string, currency: string): string {
  const normalized = normalizeCurrencyInput(value, currency);
  if (!normalized) return "";
  const digits = currencyDigits(currency);
  const [integerPart = "", fractionPart = ""] = normalized.split(".");
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return digits > 0 ? `${grouped}.${fractionPart.padEnd(digits, "0")}` : grouped;
}
