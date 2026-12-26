import { useQuery } from "react-query";
import { getAdminDashboardCards } from "@/services/adminDashboard";

export const useAdminDashboardCards = () => {
  return useQuery(["admin-dashboard-cards"], getAdminDashboardCards, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
