import type { Account, Dashboard, Person, Transaction } from "../app/api";

export type FxRateSnapshot = {
  base: string;
  date: string;
  fetchedAt: string;
  source: string;
  rates: Record<string, number>;
};

export type CurrencyTotal = {
  amountMinor: number | null;
  currency: string;
  complete: boolean;
  nativeTotals: Array<{ currency: string; amountMinor: number }>;
};

const COMMON_CURRENCIES = [
  "USD", "CAD", "EUR", "GBP", "AUD", "NZD", "CHF", "CNY", "JPY", "KRW",
  "HKD", "SGD", "INR", "MXN", "BRL", "SEK", "NOK", "DKK", "PLN", "CZK",
  "TRY", "ZAR", "ILS", "THB", "MYR", "IDR", "PHP", "RON", "HUF", "ISK",
];

const CURRENCY_REGION_OVERRIDES: Record<string, string> = {
  ANG: "CW",
  EUR: "EU",
  XAF: "CM",
  XCD: "AG",
  XOF: "SN",
  XPF: "PF",
};

let cachedCurrencyOptions: Array<{ code: string; label: string; name: string }> | undefined;

export function currencyDigits(currency: string): number {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits ?? 2;
}

export function formatMoney(amountMinor: number, currency: string): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency,
    currencyDisplay: "symbol",
  }).format(amountMinor / 10 ** currencyDigits(currency));
}

export function currencySymbol(currency: string): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  }).formatToParts(0).find((part) => part.type === "currency")?.value ?? currency;
}

export function majorToMinor(amount: number, currency: string): number | null {
  const minor = Math.round(amount * 10 ** currencyDigits(currency));
  return Number.isSafeInteger(minor) ? minor : null;
}

export function convertMinor(
  amountMinor: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Readonly<Record<string, number>>,
  baseCurrency = toCurrency,
): number | null {
  if (fromCurrency === toCurrency) return amountMinor;
  const fromMajor = amountMinor / 10 ** currencyDigits(fromCurrency);
  let toMajor: number;
  if (baseCurrency === fromCurrency) {
    const toRate = rates[toCurrency];
    if (!toRate || !Number.isFinite(toRate) || toRate <= 0) return null;
    toMajor = fromMajor * toRate;
  } else if (baseCurrency === toCurrency) {
    const fromRate = rates[fromCurrency];
    if (!fromRate || !Number.isFinite(fromRate) || fromRate <= 0) return null;
    toMajor = fromMajor / fromRate;
  } else {
    const fromRate = rates[fromCurrency];
    const toRate = rates[toCurrency];
    if (!fromRate || !toRate || fromRate <= 0 || toRate <= 0) return null;
    toMajor = (fromMajor / fromRate) * toRate;
  }
  const converted = Math.round(toMajor * 10 ** currencyDigits(toCurrency));
  return Number.isSafeInteger(converted) ? converted : null;
}

export function exchangeRate(
  fromCurrency: string,
  toCurrency: string,
  rates: Readonly<Record<string, number>>,
  baseCurrency = toCurrency,
): number | null {
  if (fromCurrency === toCurrency) return 1;
  if (baseCurrency === fromCurrency) {
    const rate = rates[toCurrency];
    return rate && Number.isFinite(rate) && rate > 0 ? rate : null;
  }
  if (baseCurrency === toCurrency) {
    const rate = rates[fromCurrency];
    return rate && Number.isFinite(rate) && rate > 0 ? 1 / rate : null;
  }
  const fromRate = rates[fromCurrency];
  const toRate = rates[toCurrency];
  return fromRate && toRate && fromRate > 0 && toRate > 0 ? toRate / fromRate : null;
}

export function formatExchangeRate(
  fromCurrency: string,
  toCurrency: string,
  rates: Readonly<Record<string, number>>,
  baseCurrency = toCurrency,
): string | null {
  const rate = exchangeRate(fromCurrency, toCurrency, rates, baseCurrency);
  if (!rate) return null;
  return `1 ${fromCurrency} = ${rate.toFixed(currencyDigits(toCurrency) >= 2 ? 4 : 2)} ${toCurrency}`;
}

export function aggregateCurrencies(
  amounts: Array<{ amountMinor: number; currency: string }>,
  displayCurrency: string,
  rates: Readonly<Record<string, number>>,
): CurrencyTotal {
  const native = new Map<string, number>();
  for (const amount of amounts) {
    native.set(amount.currency, (native.get(amount.currency) ?? 0) + amount.amountMinor);
  }
  const nativeTotals = [...native].map(([currency, amountMinor]) => ({ currency, amountMinor }));
  let complete = true;
  let total = 0;
  for (const item of nativeTotals) {
    const converted = convertMinor(item.amountMinor, item.currency, displayCurrency, rates);
    if (converted === null) complete = false;
    else total += converted;
  }
  return {
    amountMinor: complete && Number.isSafeInteger(total) ? total : null,
    currency: displayCurrency,
    complete,
    nativeTotals,
  };
}

export function accountNetWorth(accounts: Account[], displayCurrency: string, rates: Readonly<Record<string, number>>) {
  return aggregateCurrencies(accounts.flatMap((account) => {
    if (account.parentId === null || account.personId !== null || account.archivedAt) return [];
    if (["Payables", "Receivables", "Currency Exchange"].includes(account.name)) return [];
    if (account.type === "asset") return [{ amountMinor: account.balanceMinor, currency: account.currency }];
    if (account.type === "liability") return [{ amountMinor: -account.balanceMinor, currency: account.currency }];
    return [];
  }), displayCurrency, rates);
}

export function peopleTotals(
  people: Dashboard["people"] | Person[],
  field: "owedToYouMinor" | "youOweMinor",
  displayCurrency: string,
  rates: Readonly<Record<string, number>>,
) {
  return aggregateCurrencies(
    people.map((person) => ({ amountMinor: person[field], currency: person.currency })),
    displayCurrency,
    rates,
  );
}

export function transactionDisplayAmount(transaction: Transaction): {
  amountMinor: number;
  currency: string;
  destinationAmountMinor?: number;
  destinationCurrency?: string;
} | null {
  if (!transaction.postings.length) return null;
  const debit = transaction.postings.find((posting) => posting.amountMinor < 0);
  const credit = transaction.postings.find((posting) => posting.amountMinor > 0);
  if (!debit || !credit) return null;
  if (debit.currency === credit.currency) {
    return {
      amountMinor: Math.max(Math.abs(debit.amountMinor), Math.abs(credit.amountMinor)),
      currency: debit.currency,
    };
  }
  return {
    amountMinor: Math.abs(debit.amountMinor),
    currency: debit.currency,
    destinationAmountMinor: Math.abs(credit.amountMinor),
    destinationCurrency: credit.currency,
  };
}

export function currencyFlag(currency: string): string {
  const code = currency.toUpperCase();
  if (code.startsWith("X") && !CURRENCY_REGION_OVERRIDES[code]) return "🌐";
  const region = CURRENCY_REGION_OVERRIDES[code] ?? code.slice(0, 2);
  if (!/^[A-Z]{2}$/.test(region)) return "🌐";
  return String.fromCodePoint(...[...region].map((letter) => 127397 + letter.charCodeAt(0)));
}

export function currencyOptions(): Array<{ code: string; label: string; name: string }> {
  if (cachedCurrencyOptions) return cachedCurrencyOptions;
  const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] })
    .supportedValuesOf?.("currency") ?? COMMON_CURRENCIES;
  const codes = [
    ...COMMON_CURRENCIES,
    ...supported.filter((code) => !COMMON_CURRENCIES.includes(code)).sort(),
  ];
  const displayNames = "DisplayNames" in Intl
    ? new Intl.DisplayNames(["en"], { type: "currency" })
    : null;
  cachedCurrencyOptions = codes.map((code) => ({
    code,
    label: `${currencyFlag(code)} ${code}`,
    name: displayNames?.of(code) ?? code,
  }));
  return cachedCurrencyOptions;
}

export function rateStatus(snapshot?: FxRateSnapshot): string {
  if (!snapshot) return "Converting with last known rates";
  const ageMinutes = Math.max(0, Math.round((Date.now() - new Date(snapshot.fetchedAt).getTime()) / 60_000));
  const age = ageMinutes < 60 ? `${ageMinutes}m ago` : `${Math.floor(ageMinutes / 60)}h ago`;
  return `${snapshot.date} · updated ${age}`;
}
