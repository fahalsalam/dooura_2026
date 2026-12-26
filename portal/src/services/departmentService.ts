import { apiClient } from "@/services/api-client";
import { API_CONFIG } from "@/services/api-config";
import type {
  AdminDepartmentsListResponse,
  CreateAdminDepartmentRequest,
} from "@/types/department";

export async function getAdminDepartments(): Promise<AdminDepartmentsListResponse> {
  const { data } = await apiClient.get<AdminDepartmentsListResponse>(
    API_CONFIG.ADMIN_DEPARTMENTS.LIST
  );
  return data;
}

export async function createAdminDepartment(
  body: CreateAdminDepartmentRequest
): Promise<unknown> {
  const { data } = await apiClient.post<unknown>(
    API_CONFIG.ADMIN_DEPARTMENTS.CREATE,
    body
  );
  return data;
}

// Update department fields by id. Backend flag 922 (SP_AdminSystemDashboard).
export async function updateAdminDepartment(
  departmentId: number,
  body: CreateAdminDepartmentRequest
): Promise<unknown> {
  const { data } = await apiClient.put<unknown>(
    API_CONFIG.ADMIN_DEPARTMENTS.UPDATE(departmentId),
    body
  );
  return data;
}

// Soft-delete (deactivates) a department. Backend flag 923 sets IsActive=0.
export async function deleteAdminDepartment(
  departmentId: number
): Promise<unknown> {
  const { data } = await apiClient.delete<unknown>(
    API_CONFIG.ADMIN_DEPARTMENTS.DELETE(departmentId),
    { params: { isActive: false } }
  );
  return data;
}
