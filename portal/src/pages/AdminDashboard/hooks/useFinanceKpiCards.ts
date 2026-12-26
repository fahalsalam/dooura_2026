import { useQuery } from "react-query";
import { getFinanceKpiCards } from "@/services/financeDashboard";

export const useFinanceKpiCards = () => {
  return useQuery(["finance-kpi-cards"], getFinanceKpiCards, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
