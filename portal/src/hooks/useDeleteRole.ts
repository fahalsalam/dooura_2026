import { useMutation, useQueryClient } from "react-query";
import { deleteRole } from "@/services/roleService";

export function useDeleteRole() {
  const queryClient = useQueryClient();
  return useMutation(
    ({ roleId, isActive }: { roleId: number; isActive: boolean }) =>
      deleteRole(roleId, isActive),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["roles"] });
      },
    }
  );
}
