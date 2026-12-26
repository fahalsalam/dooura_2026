// useEmployeeDashboard.ts
import { useQuery } from "react-query";
import { getEmployeeDashboardCards } from "@/renderer/features/employee/dashboard/services/employeeDashboardService";

export const useEmployeeDashboard = (userId?: number | null) => {
  return useQuery(
    ["employee-feature", "dashboard", "cards", userId ?? "self"],
    () => getEmployeeDashboardCards(userId),
    {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    }
  );
};