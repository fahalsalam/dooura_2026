import { useQuery } from "react-query";
import { getManagementProjectPortfolio } from "@/services/managementDashboard";

export const useManagementProjectPortfolio = () => {
  return useQuery(["management-project-portfolio"], getManagementProjectPortfolio, {
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
};
