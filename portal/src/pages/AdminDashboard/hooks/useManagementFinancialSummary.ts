import { useQuery } from "react-query";
import { getManagementFinancialSummary } from "@/services/managementDashboard";

export const useManagementFinancialSummary = () => {
  return useQuery(["management-financial-summary"], getManagementFinancialSummary, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
