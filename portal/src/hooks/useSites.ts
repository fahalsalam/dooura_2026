import { useQuery } from "react-query";
import { getSites } from "@/services/siteService";
import type { SiteDto } from "@/types/site";

/**
 * Sites for the tenant. Pass `activeOnly` to get just the pickable set (used by
 * the project form's site picker); the Settings page lists all, active or not.
 */
export function useSites(activeOnly = false) {
  return useQuery(["sites", { activeOnly }], () => getSites(activeOnly), {
    select: (response): SiteDto[] => {
      if (!response.success || !Array.isArray(response.data)) return [];
      return [...response.data].sort((a, b) => a.siteName.localeCompare(b.siteName));
    },
  });
}
