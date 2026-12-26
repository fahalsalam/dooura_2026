import { useMutation, useQueryClient } from "react-query";
import { createSite } from "@/services/siteService";
import type { UpsertSiteRequest } from "@/types/site";

export function useCreateSite() {
  const queryClient = useQueryClient();
  return useMutation((body: UpsertSiteRequest) => createSite(body), {
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["sites"] });
    },
  });
}
