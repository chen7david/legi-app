import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
  const [text, setText] = useState(() => formatCurrencyInput(value, currency));
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCaret = useRef<number | null>(null);
  const digits = currencyDigits(currency);

  useEffect(() => {
    setText((current) => {
      if (focused) {
        const currentValue = normalizeCurrencyInput(current, currency);
        const nextValue = normalizeCurrencyInput(value, currency);
        return currentValue === nextValue ? current : formatCurrencyInputWhileTyping(nextValue, currency);
      }
      return formatCurrencyInput(value, currency);
    });
  }, [currency, focused, value]);

  useLayoutEffect(() => {
    if (pendingCaret.current === null || !inputRef.current) return;
    inputRef.current.setSelectionRange(pendingCaret.current, pendingCaret.current);
    pendingCaret.current = null;
  }, [text]);

  function updateText(rawValue: string, caret: number): void {
    const normalized = normalizeCurrencyInput(rawValue, currency);
    const nextText = formatCurrencyInputWhileTyping(normalized, currency);
    const logicalCaret = countEditableCharacters(rawValue.slice(0, caret));
    pendingCaret.current = caretForEditableCharacter(nextText, logicalCaret);
    setText(nextText);
    onChange(normalized);
  }

  return (
    <label className={`currency-amount ${variant === "hero" ? "currency-amount-hero" : ""}`}>
      {label && <span className="currency-amount-label">{label}</span>}
      <div className="currency-amount-control">
        <b aria-hidden="true">{currencySymbol(currency)}</b>
        <input
          ref={inputRef}
          aria-label={ariaLabel ?? label ?? "Amount"}
          autoFocus={autoFocus}
          inputMode="decimal"
          value={text}
          onFocus={(event) => {
            const caret = event.currentTarget.selectionStart ?? event.currentTarget.value.length;
            const nextText = formatCurrencyInputWhileTyping(value, currency);
            setFocused(true);
            setText(nextText);
            pendingCaret.current = caretForEditableCharacter(
              nextText,
              countEditableCharacters(event.currentTarget.value.slice(0, caret)),
            );
          }}
          onBlur={() => {
            setFocused(false);
            const normalized = normalizeCurrencyInput(text, currency);
            setText(formatCurrencyInput(normalized, currency));
            onChange(normalized);
          }}
          onChange={(event) => updateText(event.target.value, event.currentTarget.selectionStart ?? event.target.value.length)}
          onKeyDown={(event) => {
            if (event.key !== "Backspace" || event.currentTarget.selectionStart !== event.currentTarget.selectionEnd) return;
            const caret = event.currentTarget.selectionStart ?? 0;
            if (event.currentTarget.value[caret - 1] !== ",") return;
            event.preventDefault();
            const normalized = normalizeCurrencyInput(text, currency);
            const logicalCaret = countEditableCharacters(text.slice(0, caret));
            const nextValue = normalized.slice(0, logicalCaret - 1) + normalized.slice(logicalCaret);
            const nextText = formatCurrencyInputWhileTyping(nextValue, currency);
            pendingCaret.current = caretForEditableCharacter(nextText, logicalCaret - 1);
            setText(nextText);
            onChange(nextValue);
          }}
          placeholder={digits > 0 ? placeholder : "0"}
        />
        <span className="currency-amount-code">{currency}</span>
      </div>
    </label>
  );
}

export function formatCurrencyInputWhileTyping(value: string, currency: string): string {
  const normalized = normalizeCurrencyInput(value, currency);
  if (!normalized) return "";
  const [integerPart = "", fractionPart] = normalized.split(".");
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fractionPart === undefined ? grouped : `${grouped}.${fractionPart}`;
}

export function countEditableCharacters(value: string): number {
  return value.replaceAll(",", "").length;
}

export function caretForEditableCharacter(value: string, target: number): number {
  if (target <= 0) return 0;
  let editable = 0;
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] !== ",") editable += 1;
    if (editable >= target) return index + 1;
  }
  return value.length;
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
