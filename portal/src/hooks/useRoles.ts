import { useQuery } from "react-query";
import { getRoles } from "@/services/roleService";
import type { RoleDto } from "@/types/role";

export function useRoles() {
  return useQuery(["roles"], getRoles, {
    select: (response): RoleDto[] => {
      if (!response.success || !Array.isArray(response.data)) {
        return [];
      }
      return [...response.data].sort((a, b) => a.roleId - b.roleId);
    },
  });
}
