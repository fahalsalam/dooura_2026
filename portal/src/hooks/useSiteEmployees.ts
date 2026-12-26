import { useMutation, useQuery, useQueryClient } from "react-query";
import { getSiteEmployees, setSiteEmployees } from "@/services/siteService";
import type { SetSiteEmployeesRequest, SiteEmployeeDto } from "@/types/site";

/** Employees mapped to one site. Disabled until a site is actually chosen. */
export function useSiteEmployees(siteId?: number | null) {
  return useQuery(
    ["site-employees", siteId],
    () => getSiteEmployees(siteId as number),
    {
      enabled: typeof siteId === "number" && siteId > 0,
      select: (response): SiteEmployeeDto[] =>
        response.success && Array.isArray(response.data) ? response.data : [],
    }
  );
}

/**
 * Bulk-replaces a site's crew. Also invalidates ["sites"] because the Sites list
 * shows a per-site employeeCount that this call changes.
 */
export function useSetSiteEmployees() {
  const queryClient = useQueryClient();
  return useMutation((body: SetSiteEmployeesRequest) => setSiteEmployees(body), {
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["site-employees", variables.siteId],
      });
      void queryClient.invalidateQueries({ queryKey: ["sites"] });
    },
  });
}
