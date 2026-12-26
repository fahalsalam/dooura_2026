import { apiClient } from "@/services/api-client";
import { API_CONFIG } from "@/services/api-config";
import type {
  ProjectCategoriesListResponse,
  UpsertProjectCategoryRequest,
} from "@/types/projectCategory";

export async function getProjectCategories(): Promise<ProjectCategoriesListResponse> {
  const { data } = await apiClient.get<ProjectCategoriesListResponse>(
    API_CONFIG.PROJECT_CATEGORIES.LIST
  );
  return data;
}

export async function createProjectCategory(
  body: UpsertProjectCategoryRequest
): Promise<unknown> {
  const { data } = await apiClient.post<unknown>(
    API_CONFIG.PROJECT_CATEGORIES.CREATE,
    body
  );
  return data;
}

export async function updateProjectCategory(
  categoryId: number,
  body: UpsertProjectCategoryRequest
): Promise<unknown> {
  const { data } = await apiClient.put<unknown>(
    API_CONFIG.PROJECT_CATEGORIES.UPDATE(categoryId),
    body
  );
  return data;
}

// Soft-delete (deactivates) a category. Backend flag 4 sets IsActive=0.
export async function deleteProjectCategory(
  categoryId: number
): Promise<unknown> {
  const { data } = await apiClient.delete<unknown>(
    API_CONFIG.PROJECT_CATEGORIES.DELETE(categoryId),
    { params: { isActive: false } }
  );
  return data;
}
