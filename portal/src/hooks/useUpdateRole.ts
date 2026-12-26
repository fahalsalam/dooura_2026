import { useMutation, useQueryClient } from "react-query";
import { updateRole } from "@/services/roleService";
import type { UpdateRoleRequest } from "@/types/role";

export function useUpdateRole(roleId: number) {
  const queryClient = useQueryClient();
  return useMutation(
    (body: UpdateRoleRequest) => updateRole(roleId, body),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["roles"] });
        void queryClient.invalidateQueries({ queryKey: ["roles", roleId] });
      },
    }
  );
}
