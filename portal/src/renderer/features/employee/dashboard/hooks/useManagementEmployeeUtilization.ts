import { useQuery } from "react-query";
import { getManagementEmployeeUtilization } from "@/services/managementDashboard";

export const useManagementEmployeeUtilization = () => {
  return useQuery(["employee-feature", "dashboard", "management-employee-utilization"], getManagementEmployeeUtilization, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
