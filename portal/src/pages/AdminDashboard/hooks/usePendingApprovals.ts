import { useQuery } from "react-query";
import { getPendingApprovals } from "@/services/teamManagerDashboard";

export const usePendingApprovals = (teamId?: number | null) => {
  return useQuery(
    ["team-manager-pending-approvals", teamId ?? "all"],
    () => getPendingApprovals(teamId),
    {
      staleTime: 1000 * 60 * 2,
      refetchOnMount: "always",
      retry: 1,
    }
  );
};
