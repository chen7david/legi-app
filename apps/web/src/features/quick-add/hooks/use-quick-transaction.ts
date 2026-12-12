import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { QuickTransactionInput } from "@legi/shared";
import { api } from "../../../app/api";
import { useToast } from "../../../components/toast/ToastProvider";
import { invalidateLedgerScopes } from "../../../lib/ledger-cache";

export function useQuickTransaction(ledgerId: string, options: { notifyOnSuccess?: boolean } = {}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (input: QuickTransactionInput) => api.quickTransaction(ledgerId, input),
    onSuccess: async () => {
      await invalidateLedgerScopes(queryClient, ledgerId, ["accounts", "transactions", "dashboard", "people"]);
      if (options.notifyOnSuccess !== false) toast.success("Transaction posted");
    },
    onError: (error) => toast.error(error.message),
  });
}
