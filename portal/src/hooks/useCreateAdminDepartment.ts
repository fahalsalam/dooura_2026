import { useMutation, useQueryClient } from "react-query";
import { createAdminDepartment } from "@/services/departmentService";
import type { CreateAdminDepartmentRequest } from "@/types/department";

export function useCreateAdminDepartment() {
  const queryClient = useQueryClient();
  return useMutation(
    (body: CreateAdminDepartmentRequest) => createAdminDepartment(body),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["admin-departments"] });
      },
    }
  );
}
