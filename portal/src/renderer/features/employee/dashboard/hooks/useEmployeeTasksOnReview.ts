import { useQuery } from "react-query";
import { getEmployeeTasksOnReview } from "@/renderer/features/employee/dashboard/services/employeeDashboardService";

export const useEmployeeTasksOnReview = (userId?: number | null) => {
  return useQuery(
    ["employee-feature", "dashboard", "tasks-on-review", userId ?? "self"],
    () => getEmployeeTasksOnReview(userId),
    {
      staleTime: 1000 * 60 * 2,
      retry: 1,
    }
  );
};
