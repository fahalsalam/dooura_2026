import { apiClient } from "./api-client";
import type { PmDashboardListResponse } from "./projectManagerDashboard";

/**
 * Real tenant users for the Admin/System dashboard, from GET /getAllusers
 * (clientId comes from the JWT). Replaces the mock EMPLOYEES seed. Overhead /
 * bill-rate are derived from HourlyRate the same way SP_FinanceDashboard does
 * (overhead = 25% of rate, bill rate = 2× rate) so the columns stay consistent
 * with the Finance tab.
 */

const str = (v: unknown): string => (v == null ? "" : String(v)).trim();
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  dept: string;
  avatar: string;
  baseCost: number;
  overheadCost: number;
  billableRate: number;
  isActive: boolean;
}

function mapUser(r: Record<string, unknown>): AdminUser {
  const name = str(r.userName ?? r.UserName ?? r.name ?? r.employeeName) || "—";
  const rate = num(r.hourlyRate ?? r.HourlyRate);
  return {
    id: str(r.userId ?? r.UserID ?? r.UserId ?? r.id),
    name,
    email: str(r.email ?? r.Email),
    role: str(r.role ?? r.Role ?? r.roleName ?? r.RoleName),
    dept: str(r.department ?? r.Department),
    avatar: initialsOf(name),
    baseCost: rate,
    overheadCost: Math.round(rate * 0.25 * 100) / 100,
    billableRate: Math.round(rate * 2 * 100) / 100,
    isActive: r.isActive === false || r.IsActive === false ? false : true,
  };
}

export const getAdminUsers = async (): Promise<AdminUser[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>("/getAllusers");
  const rows = (data?.data ?? []) as unknown[];
  if (!Array.isArray(rows)) return [];
  return rows
    .map((r) => mapUser(r as Record<string, unknown>))
    .filter((u) => u.name && u.name !== "—");
};
