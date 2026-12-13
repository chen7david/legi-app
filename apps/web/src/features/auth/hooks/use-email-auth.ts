import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authClient } from "../../../app/auth-client";
import { queryKeys } from "../../../app/query-keys";

export type EmailAuthInput =
  | { mode: "signin"; email: string; password: string }
  | { mode: "signup"; name: string; email: string; password: string };

export function useEmailAuth() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: EmailAuthInput) => {
      const result = input.mode === "signin"
        ? await authClient.signIn.email({ email: input.email, password: input.password })
        : await authClient.signUp.email({ name: input.name, email: input.email, password: input.password });
      if (result.error) throw new Error(result.error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.session() }),
  });
}

export function useGoogleSignIn() {
  return useMutation({
    mutationFn: async () => {
      const callbackURL = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      const result = await authClient.signIn.social({ provider: "google", callbackURL });
      if (result.error) throw new Error(result.error.message);
    },
  });
}
