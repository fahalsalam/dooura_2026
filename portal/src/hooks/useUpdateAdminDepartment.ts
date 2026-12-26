import { useMutation, useQueryClient } from "react-query";
import { updateAdminDepartment } from "@/services/departmentService";
import type { CreateAdminDepartmentRequest } from "@/types/department";

export function useUpdateAdminDepartment() {
  const queryClient = useQueryClient();
  return useMutation(
    ({
      departmentId,
      body,
    }: {
      departmentId: number;
      body: CreateAdminDepartmentRequest;
    }) => updateAdminDepartment(departmentId, body),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["admin-departments"] });
      },
    }
  );
}
