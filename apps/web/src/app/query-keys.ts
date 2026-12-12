export const queryKeys = {
  session: () => ["session"] as const,
  authProviders: () => ["auth-providers"] as const,
  me: (userId: string) => ["me", userId] as const,
  admin: (period: string) => ["admin", period] as const,
  ledger: (ledgerId: string) => ({
    all: ["ledger", ledgerId] as const,
    dashboard: ["ledger", ledgerId, "dashboard"] as const,
    accounts: ["ledger", ledgerId, "accounts"] as const,
    people: ["ledger", ledgerId, "people"] as const,
    transactions: ["ledger", ledgerId, "transactions"] as const,
    planning: ["ledger", ledgerId, "planning"] as const,
  }),
  fxRates: (baseCurrency: string) => ["fx-rates", baseCurrency] as const,
};
