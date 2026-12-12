# Currency display and conversion

## Accounting rule

Native account and posting amounts are the source of truth. Converted values are display estimates calculated in the browser and are never written to D1 or Durable Object storage.

Every amount must carry its ISO 4217 currency. A currency's minor-unit precision comes from `Intl.NumberFormat`, so JPY uses zero decimals while CAD and USD use two.

## Display behavior

- The ledger reporting currency is the default display currency.
- Users can choose another display currency in More → Display currency.
- Original amounts are shown first with a currency badge.
- Foreign amounts receive a quiet secondary line beginning with `≈`.
- Net worth is calculated by converting each account's native balance before summing.
- If a required rate is unavailable, the app shows native values and refuses to invent a converted total.

The display-currency preference is local to the browser and is not an accounting setting.

## Rate source

The Worker exposes `/api/fx/rates?base=CAD`. It returns raw rates and metadata only:

- Primary: ECB reference rates through Frankfurter for 30 major fiat currencies.
- Fallback: Open Exchange Rates public endpoint for broader currency coverage.

Responses are cached for one hour. Because the providers publish daily reference rates, polling every five minutes would not improve accuracy. UI labels the date and source and describes the total as an estimate rather than a live trading quote.

## UI structure

Currency conversion is isolated in:

- `apps/web/src/lib/currency.ts`: pure conversion and formatting functions.
- `apps/web/src/hooks/use-fx-rates.ts`: cached React Query access to raw rates.
- `apps/web/src/components/money.tsx`: currency badges, native/converted values, and rate status.

Feature screens live under `apps/web/src/features/*`; `app.tsx` only coordinates session, navigation, theme, and display currency.
