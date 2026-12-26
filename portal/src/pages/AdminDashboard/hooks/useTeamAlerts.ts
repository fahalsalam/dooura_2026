import { useQuery } from "react-query";
import { getTeamAlerts } from "@/services/teamManagerDashboard";

export const useTeamAlerts = (teamId?: number | null) => {
  return useQuery(
    ["team-alerts", teamId ?? "all"],
    () => getTeamAlerts(teamId),
    {
      staleTime: 1000 * 60 * 2,
      refetchOnMount: "always",
      retry: 1,
    }
  );
};
