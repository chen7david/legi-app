import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BudgetCreateInput, RecurringPaymentCreateInput } from "@legi/shared";
import { api } from "../../../app/api";
import { queryKeys } from "../../../app/query-keys";
import { useToast } from "../../../components/toast/ToastProvider";
import { invalidateLedgerScopes } from "../../../lib/ledger-cache";

export function localISODate(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function usePlanning(ledgerId: string) {
  return useQuery({
    queryKey: queryKeys.ledger(ledgerId).planning,
    queryFn: () => api.planning(ledgerId, localISODate()),
  });
}

export function useCreateRecurringPayment(ledgerId: string) {
  return usePlanningMutation(
    ledgerId,
    (input: RecurringPaymentCreateInput) => api.createRecurringPayment(ledgerId, input),
    "Recurring payment added",
  );
}

export function usePostRecurringPayment(ledgerId: string) {
  return usePlanningMutation(
    ledgerId,
    (id: string) => api.postRecurringPayment(ledgerId, id),
    "Payment recorded",
  );
}

export function useArchiveRecurringPayment(ledgerId: string) {
  return usePlanningMutation(
    ledgerId,
    (id: string) => api.archiveRecurringPayment(ledgerId, id),
    "Recurring payment removed",
  );
}

export function useCreateBudget(ledgerId: string) {
  return usePlanningMutation(
    ledgerId,
    (input: BudgetCreateInput) => api.createBudget(ledgerId, input),
    "Monthly budget added",
  );
}

export function useArchiveBudget(ledgerId: string) {
  return usePlanningMutation(
    ledgerId,
    (id: string) => api.archiveBudget(ledgerId, id),
    "Budget removed",
  );
}

function usePlanningMutation<TInput>(
  ledgerId: string,
  mutationFn: (input: TInput) => Promise<unknown>,
  successMessage: string,
) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await invalidateLedgerScopes(queryClient, ledgerId, ["planning", "dashboard", "transactions"]);
      toast.success(successMessage);
    },
    onError: (error) => toast.error(error.message),
  });
}
