import { useQuery } from "react-query";
import { getFinanceCostCenterSummary } from "@/services/financeDashboard";

export const useFinanceCostCenterSummary = () => {
  return useQuery(["finance-cost-center-summary"], getFinanceCostCenterSummary, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
