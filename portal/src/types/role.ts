import type { PermissionAction } from "@/constants/permissionRoutes";

export type PagePermissionMap = Record<string, Record<PermissionAction, boolean>>;

export type RoleDetailsPayload = {
  allowedRoutes: string[];
  permission: PagePermissionMap;
};

export type CreateRoleRequest = {
  roleName: string;
  isActive: boolean;
  detailsJson: string;
};

/** Same payload as create for PUT `/auth/roles/{roleId}` */
export type UpdateRoleRequest = CreateRoleRequest;

export type RoleDto = {
  roleId: number;
  roleName: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  detailsJson: string | null;
};

export type RolesListApiResponse = {
  success: boolean;
  message?: string;
  data: RoleDto[] | null;
  errors: unknown;
  timestamp?: string;
  statusCode?: number;
};

export type RoleDetailApiResponse = {
  success: boolean;
  message?: string;
  data: RoleDto | null;
  errors: unknown;
  timestamp?: string;
  statusCode?: number;
};
