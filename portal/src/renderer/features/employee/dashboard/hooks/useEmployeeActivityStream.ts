import { useQuery } from "react-query";
import { getEmployeeActivityStream } from "@/renderer/features/employee/dashboard/services/employeeDashboardService";

export const useEmployeeActivityStream = (userId?: number | null) => {
  return useQuery(
    ["employee-feature", "dashboard", "activity-stream", userId ?? "self"],
    () => getEmployeeActivityStream(userId),
    {
      staleTime: 1000 * 60 * 2,
      retry: 1,
      enabled: userId == null || (Number.isFinite(userId) && userId > 0),
    }
  );
};
