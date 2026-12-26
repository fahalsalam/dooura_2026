import { useQuery } from "react-query";
import { getEmployeePerformance } from "@/renderer/features/employee/dashboard/services/employeeDashboardService";

export const useEmployeePerformance = (userId?: number | null) => {
  return useQuery(
    ["employee-feature", "dashboard", "performance", userId ?? "self"],
    () => getEmployeePerformance(userId),
    {
      staleTime: 1000 * 60 * 2,
      retry: 1,
      enabled: userId == null || (Number.isFinite(userId) && userId > 0),
    }
  );
};
