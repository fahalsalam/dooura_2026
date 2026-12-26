import { useQuery } from "react-query";
import { getTeamManagerDashboardCards } from "@/services/teamManagerDashboard";

/** Loads KPI cards for the selected team via GET `/getTeamManagerCards?teamId=`. */
export const useTeamManagerDashboardCards = (teamId?: number | null) => {
  const scopedTeamId =
    teamId != null && Number.isFinite(teamId) && teamId > 0 ? teamId : null;

  return useQuery(
    ["team-manager-dashboard-cards", scopedTeamId ?? "all"],
    () => getTeamManagerDashboardCards(scopedTeamId),
    {
      staleTime: 1000 * 60 * 5,
      refetchOnMount: "always",
      retry: 1,
      // Refetch whenever the picker changes so cards match the selected team.
      keepPreviousData: false,
    }
  );
};
