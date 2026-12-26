import { useQuery } from "react-query";
import { getEmployeeTasksOnRework } from "@/renderer/features/employee/dashboard/services/employeeDashboardService";

export const useEmployeeTasksOnRework = (userId?: number | null) => {
  return useQuery(
    ["employee-feature", "dashboard", "tasks-on-rework", userId ?? "self"],
    () => getEmployeeTasksOnRework(userId),
    {
      staleTime: 1000 * 60 * 2,
      retry: 1,
    }
  );
};
