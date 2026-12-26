import { useMutation, useQueryClient } from "react-query";
import { deleteAdminDepartment } from "@/services/departmentService";

export function useDeleteAdminDepartment() {
  const queryClient = useQueryClient();
  return useMutation(
    (departmentId: number) => deleteAdminDepartment(departmentId),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["admin-departments"] });
      },
    }
  );
}
