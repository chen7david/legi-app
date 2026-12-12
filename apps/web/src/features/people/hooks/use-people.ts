import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PersonCreateInput } from "@legi/shared";
import { api } from "../../../app/api";
import { queryKeys } from "../../../app/query-keys";
import { useToast } from "../../../components/toast/ToastProvider";
import { invalidateLedgerScopes } from "../../../lib/ledger-cache";

export function usePeople(ledgerId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.ledger(ledgerId).people,
    queryFn: () => api.people(ledgerId),
    enabled,
  });
}

export function useCreatePerson(ledgerId: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (input: PersonCreateInput) => api.createPerson(ledgerId, input),
    onSuccess: async () => {
      await invalidateLedgerScopes(queryClient, ledgerId, ["people", "dashboard"]);
      toast.success("Person added");
    },
    onError: (error) => toast.error(error.message),
  });
}
