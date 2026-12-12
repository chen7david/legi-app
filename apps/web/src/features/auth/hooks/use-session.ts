import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../../app/api";
import { authClient } from "../../../app/auth-client";
import { queryKeys } from "../../../app/query-keys";
import { useToast } from "../../../components/toast/ToastProvider";

export function useSession() {
  return useQuery({
    queryKey: queryKeys.session(),
    queryFn: async () => {
      const result = await authClient.getSession();
      if (result.error) throw new Error(result.error.message);
      return result.data;
    },
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export function useAuthProviders() {
  return useQuery({
    queryKey: queryKeys.authProviders(),
    queryFn: api.authProviders,
    staleTime: 5 * 60_000,
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: async () => {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.session() });
      queryClient.removeQueries({ queryKey: ["me"] });
      queryClient.removeQueries({ queryKey: ["ledger"] });
      toast.success("Signed out securely");
    },
    onError: (error) => toast.error(error.message),
  });
}
