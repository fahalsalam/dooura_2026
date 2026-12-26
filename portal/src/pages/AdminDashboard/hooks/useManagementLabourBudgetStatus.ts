import { useQuery } from "react-query";
import { getManagementLabourBudgetStatus } from "@/services/managementDashboard";

export const useManagementLabourBudgetStatus = () => {
  return useQuery(["management-labour-budget-status"], getManagementLabourBudgetStatus, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
