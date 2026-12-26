import { useMutation, useQueryClient } from "react-query";
import { updateSite } from "@/services/siteService";
import type { UpsertSiteRequest } from "@/types/site";

export function useUpdateSite() {
  const queryClient = useQueryClient();
  return useMutation(
    ({ siteId, body }: { siteId: number; body: UpsertSiteRequest }) =>
      updateSite(siteId, body),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["sites"] });
      },
    }
  );
}
