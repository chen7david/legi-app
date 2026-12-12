import type { FxRateSnapshot } from "../lib/currency";
import {
  convertMinor,
  currencyFlag,
  formatExchangeRate,
  formatMoney,
  rateStatus,
} from "../lib/currency";

export function CurrencyBadge({ currency }: { currency: string }) {
  return <span className="currency-badge"><span aria-hidden="true">{currencyFlag(currency)}</span>{currency}</span>;
}

export function MoneyValue({
  amountMinor,
  currency,
  displayCurrency,
  rates,
  className = "",
  showConverted = true,
}: {
  amountMinor: number;
  currency: string;
  displayCurrency: string;
  rates: Readonly<Record<string, number>>;
  className?: string;
  showConverted?: boolean;
}) {
  const converted = showConverted && currency !== displayCurrency
    ? convertMinor(amountMinor, currency, displayCurrency, rates)
    : null;
  const rate = showConverted && converted !== null && currency !== displayCurrency
    ? formatExchangeRate(currency, displayCurrency, rates, displayCurrency)
    : null;
  return (
    <span className={`money-stack ${className}`}>
      <strong>{formatMoney(amountMinor, currency)}</strong>
      <small>
        <CurrencyBadge currency={currency} />
        {converted !== null && <span>≈ {formatMoney(converted, displayCurrency)}</span>}
      </small>
      {rate && <span className="money-rate">{rate}</span>}
    </span>
  );
}

export function RateStatus({ snapshot }: { snapshot?: FxRateSnapshot | undefined }) {
  if (!snapshot) return <span className="rate-status">Native amounts only</span>;
  return (
    <span className="rate-status" title={snapshot.source}>
      {rateStatus(snapshot)} · {snapshot.source}
    </span>
  );
}

export function TransferRate({
  fromCurrency,
  toCurrency,
  rates,
  baseCurrency,
}: {
  fromCurrency: string;
  toCurrency: string;
  rates: Readonly<Record<string, number>>;
  baseCurrency: string;
}) {
  const label = formatExchangeRate(fromCurrency, toCurrency, rates, baseCurrency);
  return label ? <span className="transfer-rate">{label}</span> : null;
}
