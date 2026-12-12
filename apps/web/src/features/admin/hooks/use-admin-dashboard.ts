import { useQuery } from "@tanstack/react-query";
import { api, type AdminPeriod } from "../../../app/api";
import { queryKeys } from "../../../app/query-keys";

export function useAdminDashboard(period: AdminPeriod) {
  return useQuery({
    queryKey: queryKeys.admin(period),
    queryFn: () => api.adminDashboard(period),
    staleTime: 60_000,
  });
}
