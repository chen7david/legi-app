const ECB_CURRENCIES = new Set([
  "AUD", "BRL", "CAD", "CHF", "CNY", "CZK", "DKK", "EUR", "GBP", "HKD",
  "HUF", "IDR", "ILS", "INR", "ISK", "JPY", "KRW", "MXN", "MYR", "NOK",
  "NZD", "PHP", "PLN", "RON", "SEK", "SGD", "THB", "TRY", "USD", "ZAR",
]);

export type FxRateSnapshot = {
  base: string;
  date: string;
  fetchedAt: string;
  source: "ECB reference rate via Frankfurter" | "Open Exchange Rates API";
  rates: Record<string, number>;
};

type FrankfurterResponse = {
  base: string;
  date: string;
  rates: Record<string, number>;
};

type OpenExchangeRatesResponse = {
  result: string;
  base_code: string;
  time_last_update_utc: string;
  rates: Record<string, number>;
};

export function normalizeFrankfurterResponse(
  payload: FrankfurterResponse,
  fetchedAt: string,
): FxRateSnapshot {
  return {
    base: normalizeCurrency(payload.base),
    date: payload.date,
    fetchedAt,
    source: "ECB reference rate via Frankfurter",
    rates: normalizeRates(payload.rates),
  };
}

export function normalizeOpenExchangeRatesResponse(
  payload: OpenExchangeRatesResponse,
  fetchedAt: string,
): FxRateSnapshot {
  if (payload.result !== "success") {
    throw new Error("Exchange-rate provider returned an unsuccessful response");
  }
  const date = new Date(payload.time_last_update_utc);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Exchange-rate provider returned an invalid update time");
  }
  return {
    base: normalizeCurrency(payload.base_code),
    date: date.toISOString().slice(0, 10),
    fetchedAt,
    source: "Open Exchange Rates API",
    rates: normalizeRates(payload.rates),
  };
}

export async function loadFxRates(baseCurrency: string): Promise<FxRateSnapshot> {
  const base = normalizeCurrency(baseCurrency);
  if (!/^[A-Z]{3}$/.test(base)) {
    throw new Error("Currency must be a three-letter ISO code");
  }

  const cacheKey = new Request(`https://legi.internal/fx/latest/${base}`);
  const cache = (globalThis.caches as unknown as { default?: Cache } | undefined)?.default;
  const cached = await cache?.match(cacheKey);
  if (cached) return cached.json() as Promise<FxRateSnapshot>;

  const fetchedAt = new Date().toISOString();
  const snapshot = ECB_CURRENCIES.has(base)
    ? await loadFrankfurter(base, fetchedAt)
    : await loadOpenExchangeRates(base, fetchedAt);

  if (cache) {
    await cache.put(cacheKey, new Response(JSON.stringify(snapshot), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=3600",
      },
    }));
  }
  return snapshot;
}

async function loadFrankfurter(base: string, fetchedAt: string): Promise<FxRateSnapshot> {
  const response = await fetch(`https://api.frankfurter.dev/v1/latest?base=${base}`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Frankfurter returned ${response.status}`);
  }
  return normalizeFrankfurterResponse(await response.json() as FrankfurterResponse, fetchedAt);
}

async function loadOpenExchangeRates(base: string, fetchedAt: string): Promise<FxRateSnapshot> {
  const response = await fetch(`https://open.er-api.com/v6/latest/${base}`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Open Exchange Rates returned ${response.status}`);
  }
  return normalizeOpenExchangeRatesResponse(
    await response.json() as OpenExchangeRatesResponse,
    fetchedAt,
  );
}

function normalizeRates(rates: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(rates).flatMap(([currency, rate]) => {
    const code = normalizeCurrency(currency);
    return /^[A-Z]{3}$/.test(code) && Number.isFinite(rate) && rate > 0
      ? [[code, rate]]
      : [];
  }));
}

function normalizeCurrency(currency: string): string {
  return currency.trim().toUpperCase();
}
