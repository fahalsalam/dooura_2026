import { useQuery } from "react-query";
import { getEmployeeMyTasks } from "@/renderer/features/employee/dashboard/services/employeeDashboardService";

export const useEmployeeMyTasks = (userId?: number | null) => {
  return useQuery(
    ["employee-feature", "dashboard", "assigned-tasks", userId ?? "self"],
    () => getEmployeeMyTasks(userId),
    {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      // Wait until a concrete employee is selected (or self id is resolvable).
      enabled: userId == null || (Number.isFinite(userId) && userId > 0),
    }
  );
};
