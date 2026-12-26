import { useMutation, useQueryClient } from "react-query";
import { updateProjectCategory } from "@/services/projectCategoryService";
import type { UpsertProjectCategoryRequest } from "@/types/projectCategory";

export function useUpdateProjectCategory() {
  const queryClient = useQueryClient();
  return useMutation(
    ({ categoryId, body }: { categoryId: number; body: UpsertProjectCategoryRequest }) =>
      updateProjectCategory(categoryId, body),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["project-categories"] });
      },
    }
  );
}
