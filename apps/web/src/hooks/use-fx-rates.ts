import { useQuery } from "@tanstack/react-query";
import { api } from "../app/api";
import { queryKeys } from "../app/query-keys";

export function useFxRates(baseCurrency: string) {
  return useQuery({
    queryKey: queryKeys.fxRates(baseCurrency),
    queryFn: () => api.fxRates(baseCurrency),
    enabled: /^[A-Z]{3}$/.test(baseCurrency),
    staleTime: 60 * 60 * 1000,
    gcTime: 6 * 60 * 60 * 1000,
    retry: 1,
  });
}
