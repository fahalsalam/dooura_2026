import { useMutation, useQueryClient } from "react-query";
import { createRole } from "@/services/roleService";
import type { CreateRoleRequest } from "@/types/role";

export function useCreateRole() {
  const queryClient = useQueryClient();
  return useMutation(
    (body: CreateRoleRequest) => createRole(body),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["roles"] });
      },
    }
  );
}
