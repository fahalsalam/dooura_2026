import { useMutation, useQueryClient } from "react-query";
import { createProjectCategory } from "@/services/projectCategoryService";
import type { UpsertProjectCategoryRequest } from "@/types/projectCategory";

export function useCreateProjectCategory() {
  const queryClient = useQueryClient();
  return useMutation(
    (body: UpsertProjectCategoryRequest) => createProjectCategory(body),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["project-categories"] });
      },
    }
  );
}
