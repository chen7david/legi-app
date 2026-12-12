import { useQuery } from "@tanstack/react-query";
import { api } from "../../../app/api";
import { queryKeys } from "../../../app/query-keys";

export function useMe(userId?: string) {
  return useQuery({
    queryKey: queryKeys.me(userId ?? "anonymous"),
    queryFn: api.me,
    enabled: Boolean(userId),
  });
}

export function useDashboard(ledgerId?: string) {
  return useQuery({
    queryKey: queryKeys.ledger(ledgerId ?? "none").dashboard,
    queryFn: () => api.dashboard(ledgerId!),
    enabled: Boolean(ledgerId),
  });
}

export function useTransactions(ledgerId?: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.ledger(ledgerId ?? "none").transactions,
    queryFn: () => api.transactions(ledgerId!),
    enabled: Boolean(ledgerId) && enabled,
  });
}
