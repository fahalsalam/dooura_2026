import { apiClient } from "./api-client";
import type { PmDashboardListResponse } from "./projectManagerDashboard";

/**
 * Finance dashboard data (SP_FinanceDashboard flags 1020–1025), served by
 * EmployeeDashboardController. Every amount is derived live from the tenant's
 * projects (EstimatedCost / EstimatedHours), users (HourlyRate) and timer log
 * — there are no stored mock figures. Overhead, bill rate and salary are
 * derived by the SP from HourlyRate.
 */

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function str(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
}

// ─── KPI cards (flag 1020, single object) ──────────────────────────────

export interface FinanceKpiCards {
  totalBudget: number;
  totalSpent: number;
  labourBudget: number;
  labourVariance: number;
  otherExpensesBudget: number;
  otherExpensesActual: number;
  netMarginPct: number;
  labourBurnPct: number;
  totalSpentPctOfBudget: number;
  totalBudgetYoYPct: number | null;
  netMarginYoYPct: number | null;
}

function optNum(value: unknown): number | null {
  if (value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizeKpiCards(raw: unknown): FinanceKpiCards {
  const d = (raw ?? {}) as Record<string, unknown>;
  return {
    totalBudget: num(d.totalBudget ?? d.TotalBudget),
    totalSpent: num(d.totalSpent ?? d.TotalSpent),
    labourBudget: num(d.labourBudget ?? d.LabourBudget),
    labourVariance: num(d.labourVariance ?? d.LabourVariance),
    otherExpensesBudget: num(d.otherExpensesBudget ?? d.OtherExpensesBudget),
    otherExpensesActual: num(d.otherExpensesActual ?? d.OtherExpensesActual),
    netMarginPct: num(d.netMarginPct ?? d.NetMarginPct),
    labourBurnPct: num(d.labourBurnPct ?? d.LabourBurnPct),
    totalSpentPctOfBudget: num(d.totalSpentPctOfBudget ?? d.TotalSpentPctOfBudget),
    totalBudgetYoYPct: optNum(d.totalBudgetYoYPct ?? d.TotalBudgetYoYPct),
    netMarginYoYPct: optNum(d.netMarginYoYPct ?? d.NetMarginYoYPct),
  };
}

export const getFinanceKpiCards = async (): Promise<FinanceKpiCards | null> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown>>(
    "/getFinanceDashboardKpiCards"
  );
  if (!data?.success || data.data == null) return null;
  return normalizeKpiCards(data.data);
};

// ─── Labour budget vs actual by project (flag 1021) ────────────────────

export interface FinanceLabourByProjectRow {
  projectCode: string;
  projectName: string;
  labourBudget: number;
  actualCost: number;
  variance: number;
  burnPct: number;
  burnStatus: string;
}

function mapLabourRow(row: Record<string, unknown>): FinanceLabourByProjectRow {
  return {
    projectCode: str(row.projectCode ?? row.ProjectCode) || "—",
    projectName: str(row.projectName ?? row.ProjectName) || "Untitled",
    labourBudget: num(row.labourBudget ?? row.LabourBudget),
    actualCost: num(row.actualCost ?? row.ActualCost),
    variance: num(row.variance ?? row.Variance),
    burnPct: Math.max(0, num(row.burnPct ?? row.BurnPct)),
    burnStatus: str(row.burnStatus ?? row.BurnStatus).toUpperCase() || "LOW",
  };
}

export const getFinanceLabourByProject = async (): Promise<FinanceLabourByProjectRow[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getFinanceLabourBudgetVsActualByProject"
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((r) => mapLabourRow(r as Record<string, unknown>));
};

// ─── Employee cost structure & recovery (flag 1022) ────────────────────

export interface FinanceCostStructureRow {
  employeeName: string;
  employeeRole: string;
  employeeLabel: string;
  basePerHr: number;
  overheadPerHr: number;
  totalPerHr: number;
  billRatePerHr: number;
  marginPerHr: number;
  recoveryPct: number;
}

function mapCostStructureRow(row: Record<string, unknown>): FinanceCostStructureRow {
  const name = str(row.employeeName ?? row.EmployeeName) || "—";
  return {
    employeeName: name,
    employeeRole: str(row.employeeRole ?? row.EmployeeRole),
    employeeLabel: str(row.employeeLabel ?? row.EmployeeLabel) || name,
    basePerHr: num(row.basePerHr ?? row.BasePerHr),
    overheadPerHr: num(row.overheadPerHr ?? row.OverheadPerHr),
    totalPerHr: num(row.totalPerHr ?? row.TotalPerHr),
    billRatePerHr: num(row.billRatePerHr ?? row.BillRatePerHr),
    marginPerHr: num(row.marginPerHr ?? row.MarginPerHr),
    recoveryPct: num(row.recoveryPct ?? row.RecoveryPct),
  };
}

export const getFinanceEmployeeCostStructure = async (): Promise<FinanceCostStructureRow[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getFinanceEmployeeCostStructure"
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((r) => mapCostStructureRow(r as Record<string, unknown>));
};

// ─── Cost center summary (flag 1023, from project DetailsJson) ──────────

export interface FinanceCostCenterRow {
  costCenterCode: string;
  costCenterName: string;
  budgeted: number;
  actual: number;
  usedPct: number;
}

function mapCostCenterRow(row: Record<string, unknown>): FinanceCostCenterRow {
  return {
    costCenterCode: str(row.costCenterCode ?? row.CostCenterCode) || "—",
    costCenterName: str(row.costCenterName ?? row.CostCenterName) || "—",
    budgeted: num(row.budgeted ?? row.Budgeted),
    actual: num(row.actual ?? row.Actual),
    usedPct: clampPct(num(row.usedPct ?? row.UsedPct)),
  };
}

export const getFinanceCostCenterSummary = async (): Promise<FinanceCostCenterRow[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getFinanceCostCenterSummary"
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((r) => mapCostCenterRow(r as Record<string, unknown>));
};

// ─── Employee profitability (flag 1024, current calendar month) ────────

export interface FinanceProfitabilityRow {
  employeeName: string;
  salaryMonthly: number;
  totalCostMonthly: number;
  billableRevMonthly: number;
  profitLossMonthly: number;
  utilizationPct: number;
  hrsMonthly: number;
}

function mapProfitabilityRow(row: Record<string, unknown>): FinanceProfitabilityRow {
  return {
    employeeName: str(row.employeeName ?? row.EmployeeName) || "—",
    salaryMonthly: num(row.salaryMonthly ?? row.SalaryMonthly),
    totalCostMonthly: num(row.totalCostMonthly ?? row.TotalCostMonthly),
    billableRevMonthly: num(row.billableRevMonthly ?? row.BillableRevMonthly),
    profitLossMonthly: num(row.profitLossMonthly ?? row.ProfitLossMonthly),
    utilizationPct: clampPct(num(row.utilizationPct ?? row.UtilizationPct)),
    hrsMonthly: num(row.hrsMonthly ?? row.HrsMonthly),
  };
}

export const getFinanceEmployeeProfitability = async (): Promise<FinanceProfitabilityRow[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getFinanceEmployeeProfitability"
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((r) => mapProfitabilityRow(r as Record<string, unknown>));
};

// ─── Monthly labour budget vs actual trend (flag 1025) ─────────────────

export interface FinanceMonthlyTrendRow {
  yearMonth: string;
  monthLabel: string;
  budgetAedThousands: number;
  actualAedThousands: number;
  statusCategory: string;
}

function mapMonthlyTrendRow(row: Record<string, unknown>): FinanceMonthlyTrendRow {
  return {
    yearMonth: str(row.yearMonth ?? row.YearMonth),
    monthLabel: str(row.monthLabel ?? row.MonthLabel) || "—",
    budgetAedThousands: num(row.budgetAedThousands ?? row.BudgetAedThousands),
    actualAedThousands: num(row.actualAedThousands ?? row.ActualAedThousands),
    statusCategory: str(row.statusCategory ?? row.StatusCategory) || "Under budget",
  };
}

export const getFinanceMonthlyTrend = async (
  trendMonthCount = 6
): Promise<FinanceMonthlyTrendRow[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getFinanceMonthlyLabourBudgetVsActual",
    { params: { trendMonthCount } }
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((r) => mapMonthlyTrendRow(r as Record<string, unknown>));
};
