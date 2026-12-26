import { useMutation, useQueryClient } from "react-query";
import { deleteProjectCategory } from "@/services/projectCategoryService";

export function useDeleteProjectCategory() {
  const queryClient = useQueryClient();
  return useMutation(
    (categoryId: number) => deleteProjectCategory(categoryId),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["project-categories"] });
      },
    }
  );
}
