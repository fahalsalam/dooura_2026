import { useQuery } from "react-query";
import { getFinanceEmployeeProfitability } from "@/services/financeDashboard";

export const useFinanceEmployeeProfitability = () => {
  return useQuery(["finance-employee-profitability"], getFinanceEmployeeProfitability, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
