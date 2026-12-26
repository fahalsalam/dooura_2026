import { useQuery } from "react-query";
import { getFinanceLabourByProject } from "@/services/financeDashboard";

export const useFinanceLabourByProject = () => {
  return useQuery(["finance-labour-by-project"], getFinanceLabourByProject, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
