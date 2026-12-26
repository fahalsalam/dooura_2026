import { useMemo } from "react";
import { useRoles } from "@/hooks/useRoles";
import { getRoleLabelForPositionField } from "../utils";

/** Renders position: API `roleName` when provided, else role id → name via roles, else raw `position`. */
export function EmployeePositionLabel({
  position,
  roleName,
  className,
}: {
  position?: string;
  /** From user list API (`roleName`); takes precedence for display */
  roleName?: string;
  className?: string;
}) {
  const { data: roles = [] } = useRoles();
  const label = useMemo(() => {
    const fromApi = roleName?.trim();
    if (fromApi) return fromApi;
    return getRoleLabelForPositionField(position, roles);
  }, [position, roleName, roles]);
  return <span className={className}>{label}</span>;
}
