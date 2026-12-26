import { store } from "@/store";
import {
  canAuthViewModule,
  hasAuthPermission,
  type PermissionAction,
} from "@/store/auth-permissions";
import type { User } from "@/services/api";

type RoleContext = User["roleContext"] | null;

export function hasPermission(
  moduleName: string,
  action: PermissionAction,
  roleContext?: RoleContext
): boolean {
  const user = store.getState().auth.user;
  return hasAuthPermission(user, moduleName, action, roleContext);
}

export function canViewModule(moduleName: string, roleContext?: RoleContext): boolean {
  const user = store.getState().auth.user;
  return canAuthViewModule(user, moduleName, roleContext);
}
