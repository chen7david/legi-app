import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../../app/api";
import { useToast } from "../../../components/toast/ToastProvider";
import { invalidateLedgerScopes } from "../../../lib/ledger-cache";

export function useReverseTransaction(ledgerId: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) =>
      api.reverseTransaction(ledgerId, id, notes),
    onSuccess: async () => {
      await invalidateLedgerScopes(queryClient, ledgerId, ["transactions", "accounts", "people", "dashboard", "planning"]);
      toast.success("Transaction reversed");
    },
    onError: (error) => toast.error(error.message),
  });
}
