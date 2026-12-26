import { useQuery } from "react-query";
import { getManagementRevenueByQuarter } from "@/services/managementDashboard";

export const useManagementRevenueByQuarter = () => {
  return useQuery(["management-revenue-by-quarter"], getManagementRevenueByQuarter, {
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
};
