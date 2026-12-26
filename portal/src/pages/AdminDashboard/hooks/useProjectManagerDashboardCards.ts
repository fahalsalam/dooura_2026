import { useQuery } from "react-query";
import { getProjectManagerDashboardCards } from "@/services/projectManagerDashboard";

export const useProjectManagerDashboardCards = () => {
  return useQuery(["project-manager-dashboard-cards"], getProjectManagerDashboardCards, {
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
};
