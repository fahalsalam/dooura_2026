import { useQuery } from "react-query";
import { getEmployeeUpcomingMeetings } from "@/renderer/features/employee/dashboard/services/employeeDashboardService";

export const useEmployeeUpcomingMeetings = (userId?: number | null) => {
  return useQuery(
    ["employee-feature", "dashboard", "upcoming-meetings", userId ?? "self"],
    () => getEmployeeUpcomingMeetings(userId),
    {
      staleTime: 1000 * 60 * 2,
      retry: 1,
      enabled: userId == null || (Number.isFinite(userId) && userId > 0),
    }
  );
};
