import { apiClient } from "./api-client";
import type { PmDashboardListResponse } from "./projectManagerDashboard";

export interface AdminDashboardCards {
  totalUsers: number;
  usersAddedThisMonth: number;
  activeTeams: number;
  roles: number;
  departments: number;
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function normalizeAdminCardsPayload(raw: unknown): AdminDashboardCards {
  const d = raw as Record<string, unknown>;
  return {
    totalUsers: Math.max(0, Math.round(num(d.totalUsers ?? d.TotalUsers))),
    usersAddedThisMonth: Math.max(0, Math.round(num(d.usersAddedThisMonth ?? d.UsersAddedThisMonth))),
    activeTeams: Math.max(0, Math.round(num(d.activeTeams ?? d.ActiveTeams))),
    roles: Math.max(0, Math.round(num(d.roles ?? d.Roles))),
    departments: Math.max(0, Math.round(num(d.departments ?? d.Departments))),
  };
}

export const getAdminDashboardCards = async (): Promise<AdminDashboardCards | null> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown>>("/getAdminDashboardCards");
  if (!data?.success || data.data == null) return null;
  return normalizeAdminCardsPayload(data.data);
};
