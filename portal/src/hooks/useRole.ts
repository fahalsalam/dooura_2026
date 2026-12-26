import { useQuery } from "react-query";
import { getRoleById } from "@/services/roleService";
import type { RoleDto } from "@/types/role";

export function useRole(roleId: number | null) {
  return useQuery(
    ["roles", roleId],
    () => getRoleById(roleId!),
    {
      enabled: typeof roleId === "number" && roleId > 0 && !Number.isNaN(roleId),
      select: (response): RoleDto | null => {
        if (!response.success || !response.data) return null;
        return response.data;
      },
    }
  );
}
