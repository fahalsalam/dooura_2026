import { useMemo } from "react";
import { useRoles } from "@/hooks/useRoles";
import type { RoleDto } from "@/types/role";

/** Active roles for Position select — value saved to `employee.position` is String(roleId). */
export function useRolePositionOptions(_currentPosition?: string) {
  const { data: roles = [], isLoading } = useRoles();

  const activeRoles = useMemo((): RoleDto[] => {
    return [...roles]
      .filter((r) => r.isActive && r.roleName?.trim())
      .sort((a, b) => a.roleName.localeCompare(b.roleName));
  }, [roles]);

  return {
    activeRoles,
    isLoadingRoles: isLoading,
  };
}
