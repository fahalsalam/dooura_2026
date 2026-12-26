import { useMutation, useQuery, useQueryClient } from "react-query";
import { getProjectSites, setProjectSites } from "@/services/siteService";
import type { ProjectSiteDto, SetProjectSitesRequest } from "@/types/site";

/** Sites linked to one project. Disabled until a real project id is known. */
export function useProjectSites(projectId?: number | null) {
  return useQuery(
    ["project-sites", projectId],
    () => getProjectSites(projectId as number),
    {
      enabled: typeof projectId === "number" && projectId > 0,
      select: (response): ProjectSiteDto[] =>
        response.success && Array.isArray(response.data) ? response.data : [],
    }
  );
}

/** Replaces a project's whole site list. */
export function useSetProjectSites() {
  const queryClient = useQueryClient();
  return useMutation((body: SetProjectSitesRequest) => setProjectSites(body), {
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["project-sites", variables.projectId],
      });
    },
  });
}
