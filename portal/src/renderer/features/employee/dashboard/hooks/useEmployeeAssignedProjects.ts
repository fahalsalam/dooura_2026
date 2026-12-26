import { useQuery } from "react-query";
import { getEmployeeAssignedProjects } from "@/renderer/features/employee/dashboard/services/employeeDashboardService";

export const useEmployeeAssignedProjects = (userId?: number | null) => {
  return useQuery(
    ["employee-feature", "dashboard", "management-portfolio", userId ?? "self"],
    () => getEmployeeAssignedProjects(userId),
    {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      enabled: userId == null || (Number.isFinite(userId) && userId > 0),
    }
  );
};
