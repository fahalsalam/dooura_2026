import { apiClient } from "./api-client";
import type { PmDashboardListResponse } from "./projectManagerDashboard";

/**
 * Project-manager drill-down data (SP_ProjectManagerDashboard flags 1002–1005)
 * plus the shared task timer-log endpoint. All live per-project / per-task —
 * replaces the mock TASKS / EMPLOYEES drill-down in ProjectManagerDashboardView.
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
  return Math.min(100, Math.max(0, Math.round(n)));
}
function toYmd(value: unknown): string {
  const s = str(value);
  if (!s) return "";
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

/** Map a raw DB status to a DashboardShared StatusBadge key. */
export function mapDetailStatus(raw: unknown): string {
  const s = str(raw).toLowerCase().replace(/\s+/g, "-");
  if (s === "in-progress" || s === "inprogress") return "in-progress";
  if (s === "paused" || s === "on-hold" || s === "hold") return "paused";
  if (s === "review" || s === "on-review" || s === "in-review") return "review";
  if (s === "blocked") return "blocked";
  if (s === "delayed" || s === "overdue") return "delayed";
  if (s === "complete" || s === "completed" || s === "done") return "complete";
  return "todo"; // to-do, planned, new, …
}
export function mapDetailPriority(raw: unknown): string {
  const p = str(raw).toLowerCase();
  if (p === "critical") return "critical";
  if (p === "high" || p === "urgent") return "high";
  if (p === "low") return "low";
  return "medium";
}

// ─── Detail summary (flag 1002, single object) ─────────────────────────

export interface PmDetailSummary {
  projectId: number;
  projectName: string;
  clientName: string;
  team: string;
  status: string;
  dueDate: string;
  daysLeft: number;
  budget: number;
  spent: number;
  labourBudget: number;
  labourActual: number;
  overallProgressPct: number;
  labourBurnPct: number;
  risk: string;
}

function normalizeSummary(raw: unknown): PmDetailSummary {
  const d = (raw ?? {}) as Record<string, unknown>;
  return {
    projectId: num(d.ProjectID ?? d.projectId),
    projectName: str(d.ProjectName ?? d.projectName) || "Untitled",
    clientName: str(d.ClientName ?? d.clientName),
    team: str(d.Team ?? d.team) || "—",
    status: mapDetailStatus(d.Status ?? d.status),
    dueDate: toYmd(d.DueDate ?? d.dueDate),
    daysLeft: num(d.DaysLeft ?? d.daysLeft),
    budget: num(d.Budget ?? d.budget),
    spent: num(d.Spent ?? d.spent),
    labourBudget: num(d.LabourBudget ?? d.labourBudget),
    labourActual: num(d.LabourActual ?? d.labourActual),
    overallProgressPct: clampPct(num(d.OverallProgressPct ?? d.overallProgressPct)),
    labourBurnPct: clampPct(num(d.LabourBurnPct ?? d.labourBurnPct)),
    risk: str(d.Risk ?? d.risk).toLowerCase() || "low",
  };
}

export const getProjectDetailSummary = async (projectId: number): Promise<PmDetailSummary | null> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown>>(
    "/getProjectManagerDetailSummary",
    { params: { projectId } }
  );
  if (!data?.success || data.data == null) return null;
  return normalizeSummary(data.data);
};

// ─── Detail tasks (flag 1003) ──────────────────────────────────────────

export interface PmDetailTask {
  taskId: number;
  title: string;
  assigneeName: string;
  priority: string;
  status: string;
  progressPct: number;
  dueDate: string;
  daysLeft: number;
}

function mapDetailTask(row: Record<string, unknown>): PmDetailTask {
  return {
    taskId: num(row.TaskID ?? row.taskId),
    title: str(row.Title ?? row.title) || "Untitled task",
    assigneeName: str(row.AssigneeName ?? row.assigneeName),
    priority: mapDetailPriority(row.Priority ?? row.priority),
    status: mapDetailStatus(row.Status ?? row.status),
    progressPct: clampPct(num(row.ProgressPct ?? row.progressPct)),
    dueDate: toYmd(row.DueDate ?? row.dueDate),
    daysLeft: num(row.DaysLeft ?? row.daysLeft),
  };
}

export const getProjectDetailTasks = async (projectId: number): Promise<PmDetailTask[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getProjectManagerDetailTasks",
    { params: { projectId } }
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((r) => mapDetailTask(r as Record<string, unknown>));
};

// ─── Task status summary (flag 1004, single object) ────────────────────

export interface PmDetailStatusSummary {
  inProgress: number;
  paused: number;
  todo: number;
  review: number;
  completed: number;
  other: number;
}

function normalizeStatusSummary(raw: unknown): PmDetailStatusSummary {
  const d = (raw ?? {}) as Record<string, unknown>;
  return {
    inProgress: num(d.InProgress ?? d.inProgress),
    paused: num(d.Paused ?? d.paused),
    todo: num(d.Todo ?? d.todo),
    review: num(d.Review ?? d.review),
    completed: num(d.Completed ?? d.completed),
    other: num(d.Other ?? d.other),
  };
}

export const getProjectDetailStatusSummary = async (
  projectId: number
): Promise<PmDetailStatusSummary | null> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown>>(
    "/getProjectManagerDetailTaskStatusSummary",
    { params: { projectId } }
  );
  if (!data?.success || data.data == null) return null;
  return normalizeStatusSummary(data.data);
};

// ─── Budget vs labour chart (flag 1005) ────────────────────────────────

export interface PmBudgetChartRow {
  metricKey: string;
  metricLabel: string;
  amount: number;
  sortOrd: number;
}

function mapBudgetChartRow(row: Record<string, unknown>): PmBudgetChartRow {
  return {
    metricKey: str(row.MetricKey ?? row.metricKey),
    metricLabel: str(row.MetricLabel ?? row.metricLabel) || "—",
    amount: num(row.Amount ?? row.amount),
    sortOrd: num(row.SortOrd ?? row.sortOrd),
  };
}

export const getProjectDetailBudgetChart = async (
  projectId: number
): Promise<PmBudgetChartRow[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getProjectManagerDetailBudgetChart",
    { params: { projectId } }
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data
    .map((r) => mapBudgetChartRow(r as Record<string, unknown>))
    .sort((a, b) => a.sortOrd - b.sortOrd);
};

// ─── Task timer log → work sessions ────────────────────────────────────

export interface TaskWorkSession {
  date: string; // display date, e.g. "Mar 18"
  isoStart: string;
  hours: number;
  note: string;
  userName: string;
}

interface RawTimerLeg {
  action: string;
  note: string;
  startTime: string | null;
  endTime: string | null;
  userName: string;
}

function mapTimerLeg(row: Record<string, unknown>): RawTimerLeg {
  const st = row.StartTime ?? row.startTime;
  const et = row.EndTime ?? row.endTime;
  return {
    action: str(row.Action ?? row.action).toLowerCase(),
    note: str(row.Note ?? row.note),
    startTime: st ? String(st) : null,
    endTime: et ? String(et) : null,
    userName: str(row.UserName ?? row.userName) || "User",
  };
}

/** Completed pause/stop legs (start+end) → one work session each, newest first. */
export const getTaskWorkSessions = async (
  taskId: number,
  projectId: number
): Promise<TaskWorkSession[]> => {
  const { data } = await apiClient.get<PmDashboardListResponse<unknown[]>>(
    "/getTaskTimerLog",
    { params: { taskId, projectId } }
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  const legs = data.data.map((r) => mapTimerLeg(r as Record<string, unknown>));
  return legs
    .filter((l) => (l.action === "pause" || l.action === "stop") && l.startTime && l.endTime)
    .map((l) => {
      const start = new Date(l.startTime as string);
      const ms = new Date(l.endTime as string).getTime() - start.getTime();
      return {
        date: Number.isNaN(start.getTime())
          ? "—"
          : start.toLocaleDateString("en", { month: "short", day: "numeric" }),
        isoStart: l.startTime as string,
        hours: Math.max(0, ms / 3600000),
        note: l.note,
        userName: l.userName,
      };
    })
    .sort((a, b) => new Date(b.isoStart).getTime() - new Date(a.isoStart).getTime());
};
