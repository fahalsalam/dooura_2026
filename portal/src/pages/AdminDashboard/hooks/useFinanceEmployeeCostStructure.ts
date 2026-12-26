import { useQuery } from "react-query";
import { getFinanceEmployeeCostStructure } from "@/services/financeDashboard";

export const useFinanceEmployeeCostStructure = () => {
  return useQuery(["finance-employee-cost-structure"], getFinanceEmployeeCostStructure, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
