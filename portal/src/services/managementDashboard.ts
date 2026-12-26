import { apiClient } from "./api-client";
import type { PmDashboardListResponse } from "./projectManagerDashboard";
import type { Project } from "@/pages/AdminDashboard/dashboardData";

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, Math.round(n)));
}

/** Share of a budget. Not capped at 100: going over budget is what people need to see. */
function budgetPct(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function mapManagementStatus(raw: string): Project["status"] {
  const s = raw.toLowerCase().replace(/\s+/g, "-");
  if (s === "delayed" || s === "overdue") return "delayed";
  if (s === "review" || s === "on-review") return "review";
  if (s === "on-hold" || s === "paused") return "on-hold";
  if (s === "in-progress") return "in-progress";
  if (s === "active") return "active";
  return "active";
}

function mapManagementRisk(raw: string): Project["risk"] {
  const r = raw.toLowerCase();
  if (r === "critical" || r === "high") return "high";
  if (r === "medium") return "medium";
  return "low";
}

function mapManagementPortfolioRow(row: Record<string, unknown>): Project {
  const id = String(row.projectCode ?? row.ProjectCode ?? "").trim() || "—";
  const name = String(row.projectName ?? row.ProjectName ?? "").trim() || "Untitled";
  const team = String(row.department ?? row.Department ?? "").trim() || "—";
  const statusRaw = String(row.status ?? row.Status ?? "in-progress");
  const progress = clampPct(Number(row.progressPct ?? row.ProgressPct ?? 0));
  const labourVs = Math.round(budgetPct(row.labourVsActualPct ?? row.LabourVsActualPct));
  const riskRaw = String(row.risk ?? row.Risk ?? "low");
  const today = new Date().toISOString().slice(0, 10);

  return {
    id,
    name,
    client: "—",
    status: mapManagementStatus(statusRaw),
    progress,
    budget: 0,
    spent: 0,
    labourBudget: 100,
    labourActual: labourVs,
    team,
    dueDate: today,
    startDate: today,
    risk: mapManagementRisk(riskRaw),
    portfolioLabourBurnPct: labourVs,
  };
}

// ─── Cards (`/getManagementDashboardCards`) ────────────────────────────

export interface ManagementDashboardCards {
  totalProjects: number;
  delayedOrAtRisk: number;
}

export const getManagementDashboardCards = async (): Promise<ManagementDashboardCards | null> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown>>("/getManagementDashboardCards");
  if (!data?.success || data.data == null) return null;
  const d = data.data as Record<string, unknown>;
  return { totalProjects: num(d.totalProjects), delayedOrAtRisk: num(d.delayedOrAtRisk) };
};

export const getManagementProjectPortfolio = async (): Promise<Project[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getManagementProjectPortfolio"
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((row) => mapManagementPortfolioRow(row as Record<string, unknown>));
};

// ─── Employee utilization (`/getManagementEmployeeUtilization`) ──────

export interface ManagementEmployeeUtilization {
  employeeName: string;
  utilizationPct: number;
  hoursThisMonth: number;
  levelTag: string;
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function mapEmployeeUtilizationRow(row: Record<string, unknown>): ManagementEmployeeUtilization {
  const rawPct = num(row.utilizationPct ?? row.UtilizationPct);
  return {
    employeeName: String(row.employeeName ?? row.EmployeeName ?? "").trim() || "—",
    utilizationPct: Math.min(100, Math.max(0, rawPct)),
    hoursThisMonth: num(row.hoursThisMonth ?? row.HoursThisMonth),
    levelTag: String(row.levelTag ?? row.LevelTag ?? "LOW").trim().toUpperCase() || "LOW",
  };
}

export const getManagementEmployeeUtilization = async (): Promise<ManagementEmployeeUtilization[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getManagementEmployeeUtilization"
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((row) => mapEmployeeUtilizationRow(row as Record<string, unknown>));
};

// ─── Department scorecard (`/getManagementDepartmentScorecard`) ────────

export interface ManagementDepartmentScorecardRow {
  department: string;
  score: number;
  projectCount: number;
  avgProgressPct: number;
  labourUsedPct: number;
}

function mapDepartmentScorecardRow(row: Record<string, unknown>): ManagementDepartmentScorecardRow {
  return {
    department: String(row.department ?? row.Department ?? "").trim() || "—",
    score: Math.min(100, Math.max(0, num(row.score ?? row.Score))),
    projectCount: Math.max(0, Math.round(num(row.projectCount ?? row.ProjectCount))),
    avgProgressPct: Math.min(100, Math.max(0, num(row.avgProgressPct ?? row.AvgProgressPct))),
    labourUsedPct: budgetPct(row.labourUsedPct ?? row.LabourUsedPct),
  };
}

export const getManagementDepartmentScorecard = async (): Promise<ManagementDepartmentScorecardRow[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getManagementDepartmentScorecard"
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((row) => mapDepartmentScorecardRow(row as Record<string, unknown>));
};

// ─── Risk & action items (`/getManagementRiskAndActionItems`) ──────────

export interface ManagementRiskActionItem {
  projectName: string;
  risk: string;
  actionItem: string;
}

function mapRiskActionRow(row: Record<string, unknown>): ManagementRiskActionItem {
  return {
    projectName: String(row.projectName ?? row.ProjectName ?? "").trim() || "—",
    risk: String(row.risk ?? row.Risk ?? "LOW").trim() || "LOW",
    actionItem: String(row.actionItem ?? row.ActionItem ?? "").trim() || "—",
  };
}

export const getManagementRiskAndActionItems = async (): Promise<ManagementRiskActionItem[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getManagementRiskAndActionItems"
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((row) => mapRiskActionRow(row as Record<string, unknown>));
};

// ─── Labour budget status (`/getManagementLabourBudgetStatus`) ─────────

export interface ManagementLabourBudgetStatusRow {
  projectCode: string;
  labourUsedPct: number;
  status: string;
}

function mapLabourBudgetStatusRow(row: Record<string, unknown>): ManagementLabourBudgetStatusRow {
  return {
    projectCode: String(row.projectCode ?? row.ProjectCode ?? "").trim() || "—",
    labourUsedPct: budgetPct(row.labourUsedPct ?? row.LabourUsedPct),
    status: String(row.status ?? row.Status ?? "LOW").trim().toUpperCase() || "LOW",
  };
}

export const getManagementLabourBudgetStatus = async (): Promise<ManagementLabourBudgetStatusRow[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getManagementLabourBudgetStatus"
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((row) => mapLabourBudgetStatusRow(row as Record<string, unknown>));
};

// ─── Financial summary (`/getManagementFinancialSummary`) ──────────────

export interface ManagementFinancialSummary {
  totalRevenuePipeline: number;
  labourCostActual: number;
  otherExpenses: number;
  totalCost: number;
  grossMargin: number;
  /** Below zero when costs are higher than revenue. */
  grossMarginPct: number;
}

function normalizeFinancialSummary(raw: unknown): ManagementFinancialSummary {
  const d = raw as Record<string, unknown>;
  return {
    totalRevenuePipeline: num(d.totalRevenuePipeline ?? d.TotalRevenuePipeline),
    labourCostActual: num(d.labourCostActual ?? d.LabourCostActual),
    otherExpenses: num(d.otherExpenses ?? d.OtherExpenses),
    totalCost: num(d.totalCost ?? d.TotalCost),
    grossMargin: num(d.grossMargin ?? d.GrossMargin),
    grossMarginPct: num(d.grossMarginPct ?? d.GrossMarginPct),
  };
}

export const getManagementFinancialSummary = async (): Promise<ManagementFinancialSummary | null> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown>>(
    "/getManagementFinancialSummary"
  );
  if (!data?.success || data.data == null) return null;
  return normalizeFinancialSummary(data.data);
};

// ─── Revenue by quarter (`/getManagementRevenueByQuarter`) ───────────

export interface ManagementRevenueQuarter {
  quarterLabel: string;
  quarterNo: number;
  revenue: number;
}

function mapRevenueQuarterRow(row: Record<string, unknown>): ManagementRevenueQuarter {
  return {
    quarterLabel: String(row.quarterLabel ?? row.QuarterLabel ?? "").trim() || "—",
    quarterNo: Math.round(num(row.quarterNo ?? row.QuarterNo)),
    revenue: Math.max(0, num(row.revenue ?? row.Revenue)),
  };
}

export const getManagementRevenueByQuarter = async (): Promise<ManagementRevenueQuarter[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getManagementRevenueByQuarter"
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  const rows = data.data.map((row) => mapRevenueQuarterRow(row as Record<string, unknown>));
  return [...rows].sort((a, b) => a.quarterNo - b.quarterNo);
};
