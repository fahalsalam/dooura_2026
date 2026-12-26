import { useQuery } from "react-query";
import { getManagementDepartmentScorecard } from "@/services/managementDashboard";

export const useManagementDepartmentScorecard = () => {
  return useQuery(["management-department-scorecard"], getManagementDepartmentScorecard, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
