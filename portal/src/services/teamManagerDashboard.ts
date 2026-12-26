import { apiClient } from "./api-client";
import type { DashTask } from "@/pages/AdminDashboard/dashboardData";

export interface TeamManagerDashboardListResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors: unknown;
  timestamp?: string;
  statusCode?: number;
  traceId?: string;
}

/** Optional team scope for Team Manager dashboard endpoints. */
function teamScopeConfig(teamId?: number | null) {
  if (teamId == null || !Number.isFinite(teamId) || teamId <= 0) return undefined;
  // Swagger documents `projectId` on several of these routes; Team Manager UI
  // scopes by team, so we send `teamId` (and `projectId` as the same value for
  // backends that still bind the older name).
  return { params: { teamId, projectId: teamId } };
}

export interface TeamManagerDashboardCards {
  teamId: number;
  teamName: string;
  teamMembers: number;
  totalTasks: number;
  activeTasks: number;
  delayedTasks: number;
  teamHours: number;
}

// ─── Team alerts (SP_TeamManagerDashboard flag 905, `/getTeamAlerts`) ───

export interface TeamAlertItem {
  alertType: string;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  userId: number;
  userName: string;
}

function mapTeamAlertRow(row: Record<string, unknown>): TeamAlertItem {
  const s = (v: unknown) => (v == null ? "" : String(v)).trim();
  return {
    alertType: s(row.AlertType ?? row.alertType) || "INFO",
    title: s(row.Title ?? row.title),
    message: s(row.Message ?? row.message),
    createdAt: s(row.CreatedAt ?? row.createdAt),
    isRead: Boolean(row.IsRead ?? row.isRead),
    userId: Number(row.UserID ?? row.userId ?? 0) || 0,
    userName: s(row.UserName ?? row.userName),
  };
}

export const getTeamAlerts = async (
  teamId?: number | null
): Promise<TeamAlertItem[]> => {
  const { data } = await apiClient.get<TeamManagerDashboardListResponse<unknown[]>>(
    "/getTeamAlerts",
    teamScopeConfig(teamId)
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((r) => mapTeamAlertRow(r as Record<string, unknown>));
};

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function normalizeCardsPayload(raw: unknown): TeamManagerDashboardCards | null {
  // API returns `data: [{ teamId, teamName, teamMembersCount, ... }]`
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (row == null || typeof row !== "object") return null;
  const d = row as Record<string, unknown>;
  return {
    teamId: num(d.teamId ?? d.TeamId ?? d.TeamID),
    teamName: String(d.teamName ?? d.TeamName ?? "").trim(),
    teamMembers: num(
      d.teamMembersCount ?? d.TeamMembersCount ?? d.teamMembers ?? d.TeamMembers
    ),
    totalTasks: num(
      d.totalTaskCount ?? d.TotalTaskCount ?? d.totalTasks ?? d.TotalTasks
    ),
    activeTasks: num(
      d.activeTaskCount ?? d.ActiveTaskCount ?? d.activeTasks ?? d.ActiveTasks
    ),
    delayedTasks: num(
      d.delayedTaskCount ?? d.DelayedTaskCount ?? d.delayedTasks ?? d.DelayedTasks
    ),
    teamHours: num(d.teamHours ?? d.TeamHours),
  };
}

/**
 * Team Manager KPI cards — Swagger: GET `/getTeamManagerCards?teamId=`
 */
export const getTeamManagerDashboardCards = async (
  teamId?: number | null
): Promise<TeamManagerDashboardCards | null> => {
  const params =
    teamId != null && Number.isFinite(teamId) && teamId > 0
      ? { teamId }
      : undefined;
  const { data } = await apiClient.get<TeamManagerDashboardListResponse<unknown>>(
    "/getTeamManagerCards",
    params ? { params } : undefined
  );
  if (!data?.success || data.data == null) return null;
  // Empty array → no card row for this team
  if (Array.isArray(data.data) && data.data.length === 0) return null;
  return normalizeCardsPayload(data.data);
};

// ─── Team tasks board (`/getTeamTasksBoard`) ───────────────────────────

interface AssigneeJsonEntry {
  userId?: number;
  userName?: string;
}

function parsePrimaryAssignee(assigneesJson: unknown): { id: string; name: string } {
  if (assigneesJson == null || assigneesJson === "") return { id: "", name: "" };
  if (typeof assigneesJson !== "string") return { id: "", name: "" };
  try {
    const parsed = JSON.parse(assigneesJson) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return { id: "", name: "" };
    const first = parsed[0] as AssigneeJsonEntry;
    const id = first?.userId != null ? String(first.userId) : "";
    const name = String(first?.userName ?? "").trim();
    return { id, name };
  } catch {
    return { id: "", name: "" };
  }
}

function toYmdOrIso(value: unknown): string {
  if (value == null || value === "") return new Date().toISOString();
  const s = String(value);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return new Date().toISOString();
  return s.includes("T") ? s : d.toISOString().slice(0, 10);
}

function normalizeTeamTaskStatus(raw: unknown): DashTask["status"] {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
  if (s === "to-do" || s === "todo") return "todo";
  if (s === "in-progress" || s === "inprogress") return "in-progress";
  if (s === "paused" || s === "on-hold") return "paused";
  if (s === "review" || s === "on-review") return "review";
  if (s === "blocked") return "blocked";
  if (s === "delayed" || s === "overdue") return "delayed";
  if (s === "complete" || s === "done" || s === "completed") return "complete";
  return "todo";
}

function normalizeTeamPriority(raw: unknown): DashTask["priority"] {
  const p = String(raw ?? "").toLowerCase();
  if (p === "critical") return "critical";
  if (p === "high") return "high";
  if (p === "low") return "low";
  return "medium";
}

function mapTeamBoardRow(row: Record<string, unknown>): DashTask {
  const taskId =
    row.TaskAID ?? row.TaskID ?? row.taskAId ?? row.taskId ?? row.taskID ?? row.id;
  const projectId = row.ProjectID ?? row.projectId ?? row.ProjectId ?? row.projectID;
  const projectNameRaw =
    row.ProjectName ?? row.projectName ?? row.ProjectTitle ?? row.projectTitle;
  const id =
    taskId != null && taskId !== ""
      ? String(taskId).startsWith("TSK-")
        ? String(taskId)
        : `TSK-${taskId}`
      : "TSK-?";
  const project = projectId != null && projectId !== "" ? String(projectId) : "";
  const title =
    String(row.Title ?? row.title ?? row.TaskTitle ?? row.taskTitle ?? "").trim() ||
    "Untitled";

  const assigneesJson = row.AssigneesJson ?? row.assigneesJson;
  const fromJson = parsePrimaryAssignee(assigneesJson);
  const directName = String(
    row.AssigneeName ??
      row.assigneeName ??
      row.UserName ??
      row.userName ??
      row.MemberName ??
      row.memberName ??
      ""
  ).trim();
  const directId = String(
    row.AssigneeId ??
      row.assigneeId ??
      row.UserID ??
      row.userId ??
      row.MemberId ??
      row.memberId ??
      ""
  ).trim();
  const assigneeName = fromJson.name || directName;
  const assignee =
    fromJson.id || directId || (assigneeName ? assigneeName.slice(0, 24) : "?");

  const progressRaw =
    row.ProgressPct ?? row.progressPct ?? row.Progress ?? row.progress;
  let progress = num(progressRaw);
  if (!Number.isFinite(Number(progressRaw)) || progressRaw == null || progressRaw === "") {
    const st = normalizeTeamTaskStatus(row.Status ?? row.status ?? row.taskStatus);
    progress = st === "complete" ? 100 : st === "in-progress" ? 50 : 0;
  }

  return {
    id,
    title,
    project: project || "—",
    projectName:
      typeof projectNameRaw === "string" && projectNameRaw.trim()
        ? projectNameRaw.trim()
        : undefined,
    assignee,
    assigneeName: assigneeName || undefined,
    status: normalizeTeamTaskStatus(row.Status ?? row.status ?? row.taskStatus),
    priority: normalizeTeamPriority(row.Priority ?? row.priority ?? row.taskPriority),
    progress: Math.min(100, Math.max(0, progress)),
    dueDate: toYmdOrIso(row.DueDate ?? row.dueDate ?? row.due_date),
    startDate: toYmdOrIso(
      row.StartDate ?? row.startDate ?? row.CreatedAt ?? row.createdAt
    ),
    hours: num(row.ActualHours ?? row.actualHours ?? row.HoursLogged ?? row.hoursLogged),
    estimated: num(row.EstimatedHours ?? row.estimatedHours),
    deps: [],
  };
}

/**
 * Team Tasks board/list/gantt — Swagger: GET `/getTeamMemberAssignedTasks?teamId=`
 */
export const getTeamMemberAssignedTasks = async (
  teamId?: number | null
): Promise<DashTask[]> => {
  const params =
    teamId != null && Number.isFinite(teamId) && teamId > 0
      ? { teamId }
      : undefined;
  const { data } = await apiClient.get<TeamManagerDashboardListResponse<unknown>>(
    "/getTeamMemberAssignedTasks",
    params ? { params } : undefined
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((row) => mapTeamBoardRow(row as Record<string, unknown>));
};

/** @deprecated Prefer `getTeamMemberAssignedTasks` — kept as alias for older callers. */
export const getTeamTasksBoard = getTeamMemberAssignedTasks;

// ─── Weekly workload heatmap (`/getWeeklyWorkloadHeatmap`) ─────────────

export interface WeeklyWorkloadCell {
  userId: number;
  userName: string;
  dateKey: string;
  taskCount: number;
}

export interface WeeklyHeatmapColumn {
  dateKey: string;
  headerLabel: string;
}

export interface WeeklyHeatmapUserRow {
  userId: string;
  userName: string;
  initials: string;
  cells: number[];
  total: number;
}

export interface WeeklyHeatmapModel {
  columns: WeeklyHeatmapColumn[];
  rows: WeeklyHeatmapUserRow[];
  maxCell: number;
}

function dateKeyFromApi(dateRaw: unknown): string {
  const s = String(dateRaw ?? "");
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function weekdayShortFromDateKey(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return "?";
  const [y, m, day] = dateKey.split("-").map(Number);
  const d = new Date(y, m - 1, day);
  return d.toLocaleDateString("en", { weekday: "short" });
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

function mapWeeklyWorkloadRow(row: Record<string, unknown>): WeeklyWorkloadCell | null {
  const userId = num(row.UserID ?? row.userId);
  const userName = String(row.UserName ?? row.userName ?? "").trim() || "Unknown";
  const dateKey = dateKeyFromApi(row.Date ?? row.date);
  if (!dateKey) return null;
  return {
    userId,
    userName,
    dateKey,
    taskCount: Math.max(0, Math.round(num(row.TaskCount ?? row.taskCount))),
  };
}

export function buildWeeklyHeatmapModel(cells: WeeklyWorkloadCell[]): WeeklyHeatmapModel {
  if (!cells.length) {
    return { columns: [], rows: [], maxCell: 0 };
  }

  const dateKeys = [...new Set(cells.map((c) => c.dateKey))].sort();
  const userMap = new Map<string, { userName: string }>();
  cells.forEach((c) => {
    const key = String(c.userId);
    if (!userMap.has(key)) userMap.set(key, { userName: c.userName });
  });

  const countLookup = new Map<string, number>();
  cells.forEach((c) => {
    countLookup.set(`${c.userId}|${c.dateKey}`, c.taskCount);
  });

  const columns: WeeklyHeatmapColumn[] = dateKeys.map((dateKey) => ({
    dateKey,
    headerLabel: `${weekdayShortFromDateKey(dateKey)} ${dateKey.slice(8)}`,
  }));

  const rows: WeeklyHeatmapUserRow[] = [...userMap.entries()]
    .sort((a, b) => a[1].userName.localeCompare(b[1].userName, undefined, { sensitivity: "base" }))
    .map(([uid, { userName }]) => {
      const vals = dateKeys.map((dk) => countLookup.get(`${uid}|${dk}`) ?? 0);
      const total = vals.reduce((a, b) => a + b, 0);
      return {
        userId: uid,
        userName,
        initials: initialsFromName(userName),
        cells: vals,
        total,
      };
    });

  const maxCell = rows.reduce((m, r) => Math.max(m, ...r.cells, 0), 0);

  return { columns, rows, maxCell };
}

export const getWeeklyWorkloadHeatmap = async (
  teamId?: number | null
): Promise<WeeklyWorkloadCell[]> => {
  const { data } = await apiClient.get<TeamManagerDashboardListResponse<unknown>>(
    "/getWeeklyWorkloadHeatmap",
    teamScopeConfig(teamId)
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  const out: WeeklyWorkloadCell[] = [];
  for (const row of data.data) {
    const cell = mapWeeklyWorkloadRow(row as Record<string, unknown>);
    if (cell) out.push(cell);
  }
  return out;
};

// ─── Pending approvals (`/getPendingApprovals`) ─────────────────────────

export interface PendingApprovalItem {
  taskId: number;
  title: string;
  assigneeName: string;
  submittedAt: string;
  reviewerUserName: string;
  canApprove: boolean;
  canReject: boolean;
}

function asBool(v: unknown): boolean {
  return v === true || v === "true" || v === 1 || v === "1";
}

export function formatRelativeSubmitted(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const diffMs = Date.now() - t;
  if (diffMs < 0) return new Date(iso).toLocaleString();
  const sec = Math.floor(diffMs / 1000);
  if (sec < 45) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr${hr === 1 ? "" : "s"} ago`;
  const day = Math.floor(hr / 24);
  if (day < 14) return `${day} day${day === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString();
}

function mapPendingApprovalRow(row: Record<string, unknown>): PendingApprovalItem {
  const taskId = num(row.TaskID ?? row.taskId);
  const assignees = parsePrimaryAssignee(row.AssigneesJson ?? row.assigneesJson);
  return {
    taskId,
    title: String(row.Title ?? row.title ?? "").trim() || "Untitled",
    assigneeName: assignees.name || "—",
    submittedAt: String(row.SubmittedAt ?? row.submittedAt ?? ""),
    reviewerUserName: String(row.ReviewerUserName ?? row.reviewerUserName ?? "").trim() || "—",
    canApprove: asBool(row.CanApprove ?? row.canApprove),
    canReject: asBool(row.CanReject ?? row.canReject),
  };
}

export const getPendingApprovals = async (
  teamId?: number | null
): Promise<PendingApprovalItem[]> => {
  const { data } = await apiClient.get<TeamManagerDashboardListResponse<unknown>>(
    "/getPendingApprovals",
    teamScopeConfig(teamId)
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((row) => mapPendingApprovalRow(row as Record<string, unknown>));
};

// ─── Team progress (`/getTeamProgress`) ────────────────────────────────

export interface TeamProgressSnapshot {
  overallCompletionPct: number;
  inProgressTasks: number;
  pausedTasks: number;
  reviewTasks: number;
  completedTasks: number;
  totalTasks: number;
}

function normalizeTeamProgressPayload(raw: unknown): TeamProgressSnapshot {
  const d = raw as Record<string, unknown>;
  return {
    overallCompletionPct: Math.min(100, Math.max(0, num(d.OverallCompletionPct ?? d.overallCompletionPct))),
    inProgressTasks: num(d.InProgressTasks ?? d.inProgressTasks),
    pausedTasks: num(d.PausedTasks ?? d.pausedTasks),
    reviewTasks: num(d.ReviewTasks ?? d.reviewTasks),
    completedTasks: num(d.CompletedTasks ?? d.completedTasks),
    totalTasks: num(d.TotalTasks ?? d.totalTasks),
  };
}

export const getTeamProgress = async (
  teamId?: number | null
): Promise<TeamProgressSnapshot | null> => {
  const { data } = await apiClient.get<TeamManagerDashboardListResponse<unknown>>(
    "/getTeamProgress",
    teamScopeConfig(teamId)
  );
  if (!data?.success || data.data == null) return null;
  return normalizeTeamProgressPayload(data.data);
};
