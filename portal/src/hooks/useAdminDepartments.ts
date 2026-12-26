import { useQuery } from "react-query";
import { getAdminDepartments } from "@/services/departmentService";
import type { AdminDepartmentDto } from "@/types/department";

export function useAdminDepartments() {
  return useQuery(["admin-departments"], getAdminDepartments, {
    select: (response): AdminDepartmentDto[] => {
      if (!response.success || !Array.isArray(response.data)) {
        return [];
      }
      return [...response.data].sort(
        (a, b) => a.departmentId - b.departmentId
      );
    },
  });
}
