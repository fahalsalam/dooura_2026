import { useQuery } from "react-query";
import { getTeamProgress } from "@/services/teamManagerDashboard";

export const useTeamProgress = (teamId?: number | null) => {
  return useQuery(
    ["team-manager-team-progress", teamId ?? "all"],
    () => getTeamProgress(teamId),
    {
      staleTime: 1000 * 60 * 2,
      refetchOnMount: "always",
      retry: 1,
    }
  );
};
