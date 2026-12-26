import { useQuery } from "react-query";
import { getTeamMemberAssignedTasks } from "@/services/teamManagerDashboard";

/** Team Tasks section — GET `/getTeamMemberAssignedTasks?teamId=` */
export const useTeamTasksBoard = (teamId?: number | null) => {
  const scopedTeamId =
    teamId != null && Number.isFinite(teamId) && teamId > 0 ? teamId : null;

  return useQuery(
    ["team-member-assigned-tasks", scopedTeamId ?? "all"],
    () => getTeamMemberAssignedTasks(scopedTeamId),
    {
      staleTime: 1000 * 60 * 2,
      refetchOnMount: "always",
      retry: 1,
      keepPreviousData: false,
    }
  );
};
