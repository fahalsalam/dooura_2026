import { apiClient } from "@/services/api-client";
import { API_CONFIG } from "@/services/api-config";
import type {
  CreateRoleRequest,
  RoleDetailApiResponse,
  RolesListApiResponse,
  UpdateRoleRequest,
} from "@/types/role";

export async function getRoles(): Promise<RolesListApiResponse> {
  const { data } = await apiClient.get<RolesListApiResponse>(
    API_CONFIG.AUTH.ROLES
  );
  return data;
}

export async function getRoleById(
  roleId: number
): Promise<RoleDetailApiResponse> {
  const { data } = await apiClient.get<RolesListApiResponse>(
    API_CONFIG.AUTH.ROLES,
    { params: { roleId } }
  );

  const roleFromList = Array.isArray(data.data)
    ? data.data.find((r) => r.roleId === roleId) ?? null
    : null;

  return {
    success: data.success,
    message: data.message,
    data: roleFromList,
    errors: data.errors,
    timestamp: data.timestamp,
    statusCode: data.statusCode,
  };
}

export async function createRole(
  body: CreateRoleRequest
): Promise<unknown> {
  const { data } = await apiClient.post<unknown>(
    API_CONFIG.AUTH.ROLES,
    body
  );
  return data;
}

export async function updateRole(
  roleId: number,
  body: UpdateRoleRequest
): Promise<unknown> {
  const { data } = await apiClient.put<unknown>(
    API_CONFIG.AUTH.ROLE_BY_ID(roleId),
    body
  );
  return data;
}

export async function deleteRole(
  roleId: number,
  isActive: boolean
): Promise<unknown> {
  const { data } = await apiClient.delete<unknown>(
    API_CONFIG.AUTH.ROLE_BY_ID(roleId),
    { params: { isActive } }
  );
  return data;
}
