import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { currencyFlag, currencyOptions } from "../lib/currency";

export function CurrencySelect({
  value,
  onChange,
  label = "Currency",
  compact = false,
}: {
  value: string;
  onChange: (currency: string) => void;
  label?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const options = currencyOptions();
  const selected = options.find((option) => option.code === value);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return options.slice(0, 12);
    return options.filter((option) =>
      option.code.toLowerCase().includes(normalized)
      || option.name.toLowerCase().includes(normalized),
    ).slice(0, 20);
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    function close(event: MouseEvent): void {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  function choose(currency: string): void {
    onChange(currency);
    setOpen(false);
    setQuery("");
  }

  return (
    <div className={`currency-picker ${compact ? "currency-picker-compact" : ""}`} ref={container}>
      {!compact && <span className="currency-picker-label">{label}</span>}
      <button
        type="button"
        className="currency-picker-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="currency-picker-flag">{currencyFlag(value)}</span>
        <span><b>{value}</b>{!compact && <small>{selected?.name ?? value}</small>}</span>
        <ChevronDown />
      </button>
      {open && (
        <div className="currency-picker-menu">
          <label className="currency-picker-search">
            <Search />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  setOpen(false);
                }
                if (event.key === "Enter" && filtered[0]) {
                  event.preventDefault();
                  choose(filtered[0].code);
                }
              }}
              placeholder="Type USD, EUR, CAD…"
              aria-label="Search currencies"
            />
          </label>
          {!query && <p className="currency-picker-hint">Recommended · type to search all currencies</p>}
          <div className="currency-picker-list" role="listbox">
            {filtered.map((option) => (
              <button
                key={option.code}
                type="button"
                role="option"
                aria-selected={option.code === value}
                className={option.code === value ? "selected" : ""}
                onClick={() => choose(option.code)}
              >
                <span className="currency-picker-flag">{currencyFlag(option.code)}</span>
                <span><b>{option.code}</b><small>{option.name}</small></span>
                {option.code === value && <Check />}
              </button>
            ))}
            {!filtered.length && <p className="currency-picker-empty">No matching currency.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
