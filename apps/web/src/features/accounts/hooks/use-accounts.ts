import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AccountCreateInput, AccountUpdateInput } from "@legi/shared";
import { api } from "../../../app/api";
import { queryKeys } from "../../../app/query-keys";
import { useToast } from "../../../components/toast/ToastProvider";
import { invalidateLedgerScopes } from "../../../lib/ledger-cache";

export function useAccounts(ledgerId: string) {
  return useQuery({
    queryKey: queryKeys.ledger(ledgerId).accounts,
    queryFn: () => api.accounts(ledgerId),
  });
}

export function useCreateAccount(ledgerId: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (input: AccountCreateInput) => api.createAccount(ledgerId, input),
    onSuccess: async () => {
      await invalidateLedgerScopes(queryClient, ledgerId, ["accounts", "dashboard"]);
      toast.success("Account added");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUpdateAccount(ledgerId: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: AccountUpdateInput }) =>
      api.updateAccount(ledgerId, id, input),
    onSuccess: async () => {
      await invalidateLedgerScopes(queryClient, ledgerId, ["accounts", "dashboard", "transactions", "planning"]);
      toast.success("Account renamed");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useArchiveAccount(ledgerId: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (id: string) => api.archiveAccount(ledgerId, id),
    onSuccess: async () => {
      await invalidateLedgerScopes(queryClient, ledgerId, ["accounts", "dashboard", "transactions", "planning"]);
      toast.success("Account removed");
    },
    onError: (error) => toast.error(error.message),
  });
}
