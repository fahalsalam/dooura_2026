import { apiClient } from "@/services/api-client";
import { API_CONFIG } from "@/services/api-config";
import type {
  ProjectSitesListResponse,
  SetSiteEmployeesRequest,
  SiteEmployeesListResponse,
  SetProjectSitesRequest,
  SitesListResponse,
  UpsertSiteRequest,
} from "@/types/site";

/** All sites for the tenant. `activeOnly` asks the backend to filter. */
export async function getSites(activeOnly?: boolean): Promise<SitesListResponse> {
  const { data } = await apiClient.get<SitesListResponse>(API_CONFIG.SITES.LIST, {
    params: activeOnly ? { isActive: true } : undefined,
  });
  return data;
}

export async function createSite(body: UpsertSiteRequest): Promise<unknown> {
  const { data } = await apiClient.post<unknown>(API_CONFIG.SITES.CREATE, body);
  return data;
}

export async function updateSite(
  siteId: number,
  body: UpsertSiteRequest
): Promise<unknown> {
  const { data } = await apiClient.put<unknown>(API_CONFIG.SITES.UPDATE(siteId), body);
  return data;
}

/** Soft-delete (deactivates) a site. Backend flag 4 sets IsActive=0 and keeps project links. */
export async function deleteSite(siteId: number): Promise<unknown> {
  const { data } = await apiClient.delete<unknown>(API_CONFIG.SITES.DELETE(siteId), {
    params: { isActive: false },
  });
  return data;
}

/** The sites currently linked to one project. */
export async function getProjectSites(
  projectId: number
): Promise<ProjectSitesListResponse> {
  const { data } = await apiClient.get<ProjectSitesListResponse>(
    API_CONFIG.SITES.BY_PROJECT(projectId)
  );
  return data;
}

/** REPLACES the project's whole site list — send every id you want kept. */
export async function setProjectSites(
  body: SetProjectSitesRequest
): Promise<unknown> {
  const { data } = await apiClient.put<unknown>(
    API_CONFIG.SITES.SET_FOR_PROJECT,
    body
  );
  return data;
}

/** The employees currently mapped to one site. */
export async function getSiteEmployees(
  siteId: number
): Promise<SiteEmployeesListResponse> {
  const { data } = await apiClient.get<SiteEmployeesListResponse>(
    API_CONFIG.SITES.EMPLOYEES(siteId)
  );
  return data;
}

/** Bulk-REPLACES the site's crew — send every employee who should be on it. */
export async function setSiteEmployees(
  body: SetSiteEmployeesRequest
): Promise<unknown> {
  const { data } = await apiClient.put<unknown>(
    API_CONFIG.SITES.SET_EMPLOYEES,
    body
  );
  return data;
}
