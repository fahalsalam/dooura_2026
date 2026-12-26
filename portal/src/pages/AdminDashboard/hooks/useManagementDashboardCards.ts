import { useQuery } from "react-query";
import { getManagementDashboardCards } from "@/services/managementDashboard";

export const useManagementDashboardCards = () => {
  return useQuery(["management-dashboard-cards"], getManagementDashboardCards, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
