import { useQuery } from "react-query";
import { getProjectPortfolio } from "@/services/projectManagerDashboard";

export const useProjectPortfolio = () => {
  return useQuery(["project-manager-portfolio"], getProjectPortfolio, {
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
};
