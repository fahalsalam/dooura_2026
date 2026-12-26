import { useQuery } from "react-query";
import { getFinanceMonthlyTrend } from "@/services/financeDashboard";

export const useFinanceMonthlyTrend = (trendMonthCount = 6) => {
  return useQuery(
    ["finance-monthly-trend", trendMonthCount],
    () => getFinanceMonthlyTrend(trendMonthCount),
    {
      staleTime: 1000 * 60 * 2,
      retry: 1,
    }
  );
};
