import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "../app/query-keys";

export type LedgerQueryScope = "dashboard" | "accounts" | "people" | "transactions" | "planning";

export async function invalidateLedgerScopes(
  queryClient: QueryClient,
  ledgerId: string,
  scopes: readonly LedgerQueryScope[],
): Promise<void> {
  const keys = queryKeys.ledger(ledgerId);
  await Promise.all(scopes.map((scope) => queryClient.invalidateQueries({ queryKey: keys[scope] })));
}
