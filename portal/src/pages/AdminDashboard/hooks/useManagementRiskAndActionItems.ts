import { useQuery } from "react-query";
import { getManagementRiskAndActionItems } from "@/services/managementDashboard";

export const useManagementRiskAndActionItems = () => {
  return useQuery(["management-risk-and-action-items"], getManagementRiskAndActionItems, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
