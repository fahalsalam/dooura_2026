import { useMutation, useQueryClient } from "react-query";
import { deleteSite } from "@/services/siteService";

export function useDeleteSite() {
  const queryClient = useQueryClient();
  return useMutation((siteId: number) => deleteSite(siteId), {
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["sites"] });
    },
  });
}
