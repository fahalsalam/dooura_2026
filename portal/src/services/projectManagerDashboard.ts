import { apiClient } from "./api-client";
import type { Project } from "@/pages/AdminDashboard/dashboardData";

export interface PmDashboardListResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors: unknown;
}

export interface ProjectManagerDashboardCards {
  totalProjects: number;
  totalBudget: number;
  totalSpent: number;
  delayedOrAtRisk: number;
}

function toYmd(value: unknown): string {
  if (value == null || value === "") return new Date().toISOString().slice(0, 10);
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, Math.round(n)));
}

function mapPortfolioStatus(raw: string): Project["status"] {
  const s = raw.toLowerCase().replace(/\s+/g, "-");
  if (s === "delayed" || s === "overdue") return "delayed";
  if (s === "review" || s === "on-review") return "review";
  if (s === "on-hold" || s === "paused") return "on-hold";
  if (s === "in-progress") return "in-progress";
  return "active";
}

function mapPortfolioRisk(raw: string): Project["risk"] {
  const r = raw.toLowerCase();
  if (r === "critical" || r === "high") return "high";
  if (r === "medium") return "medium";
  return "low";
}

function mapPortfolioRow(row: Record<string, unknown>): Project {
  const projectId = row.ProjectID ?? row.projectId ?? row.projectID;
  const id = projectId != null && projectId !== "" ? String(projectId) : "";
  const name = String(row.ProjectName ?? row.projectName ?? "").trim() || "Untitled";
  const team = String(row.Team ?? row.team ?? "").trim() || "—";
  const statusRaw = String(row.Status ?? row.status ?? "in-progress");
  const progress = clampPct(Number(row.ProgressPct ?? row.progressPct ?? 0));
  const budget = Number(row.Budget ?? row.budget ?? 0);
  const budgetSafe = Number.isFinite(budget) ? budget : 0;
  const labourBurnPct = clampPct(Number(row.LabourBurnPct ?? row.labourBurnPct ?? 0));
  const riskRaw = String(row.Risk ?? row.risk ?? "low");
  const dueDate = toYmd(row.DueDate ?? row.dueDate);

  return {
    id,
    name,
    client: "—",
    status: mapPortfolioStatus(statusRaw),
    progress,
    budget: budgetSafe,
    spent: 0,
    labourBudget: Math.max(1, budgetSafe || 1),
    labourActual: 0,
    team,
    dueDate,
    startDate: dueDate,
    risk: mapPortfolioRisk(riskRaw),
    portfolioLabourBurnPct: labourBurnPct,
  };
}

function normalizeCardsPayload(raw: unknown): ProjectManagerDashboardCards {
  const d = raw as Record<string, unknown>;
  return {
    totalProjects: Number(d.TotalProjects ?? d.totalProjects ?? 0) || 0,
    totalBudget: Number(d.TotalBudget ?? d.totalBudget ?? 0) || 0,
    totalSpent: Number(d.TotalSpent ?? d.totalSpent ?? 0) || 0,
    delayedOrAtRisk: Number(d.DelayedOrAtRisk ?? d.delayedOrAtRisk ?? 0) || 0,
  };
}

export const getProjectManagerDashboardCards = async (): Promise<ProjectManagerDashboardCards | null> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown>>(
    "/getProjectManagerDashboardCards"
  );
  if (!data?.success || data.data == null) return null;
  return normalizeCardsPayload(data.data);
};

export const getProjectPortfolio = async (): Promise<Project[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getProjectPortfolio"
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((row) => mapPortfolioRow(row as Record<string, unknown>));
};
