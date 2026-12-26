import { API_CONFIG, buildApiUrl } from "@/services/api-config";
import { apiService } from "@/services/api";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

async function get<T>(endpoint: string): Promise<T> {
  const url = buildApiUrl(endpoint);
  const token = apiService.getToken();
  const res = await fetch(url, {
    method: "GET",
    headers: {
      ...API_CONFIG.DEFAULT_HEADERS,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const json = (await res.json()) as ApiEnvelope<T>;
  if (!res.ok || !json.success) {
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json.data;
}

/* ---------- Project list (for the filter dropdown) ---------- */
export interface ProjectOption {
  projectId: number;
  projectName: string;
}
export async function fetchReportProjects(): Promise<ProjectOption[]> {
  const rows = await get<any[]>(API_CONFIG.PROJECTS.LIST);
  if (!Array.isArray(rows)) return [];
  return rows
    .map((r) => ({
      projectId: Number(r.projectId ?? r.projectID ?? r.ProjectID ?? r.ProjectId),
      projectName: (r.projectName ?? r.ProjectName ?? "").toString().trim(),
    }))
    .filter((p) => Number.isFinite(p.projectId) && p.projectId > 0)
    .map((p) => ({ ...p, projectName: p.projectName || `Project ${p.projectId}` }));
}

/** One row of the Time Logged Summary report. */
export interface TimeLoggedRow {
  userId: number;
  userName: string;
  email: string | null;
  loggedSeconds: number;
  taskCount: number;
  projectCount: number;
  activeDays: number;
}

export interface TimeLoggedEntry {
  userId: number;
  userName: string;
  email: string | null;
  loggedHours: number;
  taskCount: number;
  projectCount: number;
  activeDays: number;
}

export async function fetchTimeLogged(params: {
  fromDate: string;
  toDate: string;
  userId?: number | null;
  projectId?: number | null;
}): Promise<TimeLoggedEntry[]> {
  const rows = await get<TimeLoggedRow[]>(
    API_CONFIG.REPORTS.TIME_LOGGED(params.fromDate, params.toDate, params.userId, params.projectId)
  );
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    email: (r.email ?? "")?.trim() || null,
    loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
    taskCount: Number(r.taskCount) || 0,
    projectCount: Number(r.projectCount) || 0,
    activeDays: Number(r.activeDays) || 0,
  }));
}

/* ---------- Attendance Register ---------- */
export interface AttendanceEntry {
  sessionId: number;
  userId: number;
  userName: string;
  sessionDate: string | null;
  checkInTime: string | null;
  checkOutTime: string | null;
  workingHours: number;
  breakHours: number;
  lunchHours: number;
  status: string;
}

export async function fetchAttendance(params: {
  fromDate: string;
  toDate: string;
  userId?: number | null;
}): Promise<AttendanceEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.ATTENDANCE(params.fromDate, params.toDate, params.userId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    sessionId: Number(r.sessionId),
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    sessionDate: r.sessionDate ?? null,
    checkInTime: r.checkInTime ?? null,
    checkOutTime: r.checkOutTime ?? null,
    workingHours: (Number(r.workingSeconds) || 0) / 3600,
    breakHours: (Number(r.breakSeconds) || 0) / 3600,
    lunchHours: (Number(r.lunchSeconds) || 0) / 3600,
    status: (r.status ?? "").trim() || "—",
  }));
}

/* ---------- Labor Cost ---------- */
export interface LaborCostEntry {
  userId: number;
  userName: string;
  hourlyRate: number;
  loggedHours: number;
  laborCost: number;
}

export async function fetchLaborCost(params: {
  fromDate: string;
  toDate: string;
  userId?: number | null;
  projectId?: number | null;
}): Promise<LaborCostEntry[]> {
  const rows = await get<any[]>(
    API_CONFIG.REPORTS.LABOR_COST(params.fromDate, params.toDate, params.userId, params.projectId)
  );
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    hourlyRate: Number(r.hourlyRate) || 0,
    loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
    laborCost: Number(r.laborCost) || 0,
  }));
}

/* ---------- Project Status Overview ---------- */
export interface ProjectStatusEntry {
  projectId: number;
  projectName: string;
  status: string;
  priority: string;
  clientName: string | null;
  startDate: string | null;
  endDate: string | null;
  taskCount: number;
  completedCount: number;
  progress: number;
}

export async function fetchProjectStatus(projectId?: number | null): Promise<ProjectStatusEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.PROJECT_STATUS(projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const taskCount = Number(r.taskCount) || 0;
    const completedCount = Number(r.completedCount) || 0;
    return {
      projectId: Number(r.projectId),
      projectName: (r.projectName ?? "").trim() || `Project ${r.projectId}`,
      status: (r.status ?? "").trim() || "—",
      priority: (r.priority ?? "").trim() || "—",
      clientName: (r.clientName ?? "")?.trim() || null,
      startDate: r.startDate ?? null,
      endDate: r.endDate ?? null,
      taskCount,
      completedCount,
      progress: taskCount > 0 ? Math.round((completedCount / taskCount) * 100) : 0,
    };
  });
}

/* ---------- Logged vs Estimated ---------- */
export interface LoggedVsEstimatedEntry {
  taskId: number;
  title: string;
  projectName: string | null;
  status: string;
  estimatedHours: number;
  loggedHours: number;
}
export async function fetchLoggedVsEstimated(params: {
  fromDate: string;
  toDate: string;
  projectId?: number | null;
}): Promise<LoggedVsEstimatedEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.LOGGED_VS_ESTIMATED(params.fromDate, params.toDate, params.projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    taskId: Number(r.taskId),
    title: (r.title ?? "").trim() || `Task ${r.taskId}`,
    projectName: (r.projectName ?? "")?.trim() || null,
    status: (r.status ?? "").trim() || "—",
    estimatedHours: Number(r.estimatedHours) || 0,
    loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
  }));
}

/* ---------- Overdue Tasks ---------- */
export interface OverdueTaskEntry {
  taskId: number;
  title: string;
  projectName: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  daysOverdue: number;
  assigneeName: string;
}
export async function fetchOverdueTasks(projectId?: number | null): Promise<OverdueTaskEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.OVERDUE_TASKS(projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    taskId: Number(r.taskId),
    title: (r.title ?? "").trim() || `Task ${r.taskId}`,
    projectName: (r.projectName ?? "")?.trim() || null,
    status: (r.status ?? "").trim() || "—",
    priority: (r.priority ?? "").trim() || "—",
    dueDate: r.dueDate ?? null,
    daysOverdue: Number(r.daysOverdue) || 0,
    assigneeName: (r.assigneeName ?? "").trim() || "Unassigned",
  }));
}

/* ---------- Throughput ---------- */
export interface ThroughputEntry {
  day: string;
  created: number;
  completed: number;
}
export async function fetchThroughput(params: { fromDate: string; toDate: string; projectId?: number | null }): Promise<ThroughputEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.THROUGHPUT(params.fromDate, params.toDate, params.projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    day: r.day ?? "",
    created: Number(r.created) || 0,
    completed: Number(r.completed) || 0,
  }));
}

/* ---------- Meetings ---------- */
export interface MeetingEntry {
  meetingId: number;
  title: string;
  meetingDate: string | null;
  meetingTime: string | null;
  organizer: string;
  projectName: string | null;
  meetingUrl: string | null;
  participantCount: number;
}
export async function fetchMeetings(params: { fromDate: string; toDate: string; projectId?: number | null }): Promise<MeetingEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.MEETINGS(params.fromDate, params.toDate, params.projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    meetingId: Number(r.meetingId),
    title: (r.title ?? "").trim() || "Untitled meeting",
    meetingDate: r.meetingDate ?? null,
    meetingTime: r.meetingTime ?? null,
    organizer: (r.organizer ?? "").trim() || "—",
    projectName: (r.projectName ?? "")?.trim() || null,
    meetingUrl: (r.meetingUrl ?? "")?.trim() || null,
    participantCount: Number(r.participantCount) || 0,
  }));
}

/* ---------- Workload Balance ---------- */
export interface WorkloadEntry {
  userId: number;
  userName: string;
  assignedTasks: number;
  completedTasks: number;
  loggedHours: number;
}
export async function fetchWorkload(params: { fromDate: string; toDate: string; projectId?: number | null }): Promise<WorkloadEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.WORKLOAD(params.fromDate, params.toDate, params.projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    assignedTasks: Number(r.assignedTasks) || 0,
    completedTasks: Number(r.completedTasks) || 0,
    loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
  }));
}

/* ---------- Activity Ranking ---------- */
export interface ActivityRankEntry {
  userId: number;
  userName: string;
  activityCount: number;
  comments: number;
  timerEvents: number;
  statusChanges: number;
}
export async function fetchActivityRanking(params: { fromDate: string; toDate: string; projectId?: number | null }): Promise<ActivityRankEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.ACTIVITY_RANKING(params.fromDate, params.toDate, params.projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    activityCount: Number(r.activityCount) || 0,
    comments: Number(r.comments) || 0,
    timerEvents: Number(r.timerEvents) || 0,
    statusChanges: Number(r.statusChanges) || 0,
  }));
}

/* ---------- Billable Hours ---------- */
export interface BillableEntry {
  projectId: number;
  projectName: string;
  clientName: string | null;
  loggedHours: number;
}
export async function fetchBillableHours(params: { fromDate: string; toDate: string; projectId?: number | null }): Promise<BillableEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.BILLABLE_HOURS(params.fromDate, params.toDate, params.projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    projectId: Number(r.projectId),
    projectName: (r.projectName ?? "").trim() || `Project ${r.projectId}`,
    clientName: (r.clientName ?? "")?.trim() || null,
    loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
  }));
}

/* ---------- Unassigned Tasks ---------- */
export interface UnassignedTaskEntry {
  taskId: number;
  title: string;
  projectName: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
}
export async function fetchUnassignedTasks(projectId?: number | null): Promise<UnassignedTaskEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.UNASSIGNED_TASKS(projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    taskId: Number(r.taskId),
    title: (r.title ?? "").trim() || `Task ${r.taskId}`,
    projectName: (r.projectName ?? "")?.trim() || null,
    status: (r.status ?? "").trim() || "—",
    priority: (r.priority ?? "").trim() || "—",
    dueDate: r.dueDate ?? null,
  }));
}

/* ---------- Budget vs Actual ---------- */
export interface BudgetVsActualEntry {
  projectId: number;
  projectName: string;
  clientName: string | null;
  estimatedCost: number;
  actualCost: number;
  loggedHours: number;
}
export async function fetchBudgetVsActual(projectId?: number | null): Promise<BudgetVsActualEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.BUDGET_VS_ACTUAL(projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    projectId: Number(r.projectId),
    projectName: (r.projectName ?? "").trim() || `Project ${r.projectId}`,
    clientName: (r.clientName ?? "")?.trim() || null,
    estimatedCost: Number(r.estimatedCost) || 0,
    actualCost: Number(r.actualCost) || 0,
    loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
  }));
}

/* ---------- Org Activity Log ---------- */
export interface ActivityLogEntry {
  historyId: number;
  eventType: string;
  title: string;
  summary: string;
  occurredAt: string;
  actorName: string;
  taskTitle: string | null;
  projectName: string | null;
}
export async function fetchActivityLog(params: { fromDate: string; toDate: string; projectId?: number | null }): Promise<ActivityLogEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.ACTIVITY_LOG(params.fromDate, params.toDate, params.projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    historyId: Number(r.historyId),
    eventType: (r.eventType ?? "").trim() || "Activity",
    title: (r.title ?? "").trim() || (r.eventType ?? "Activity"),
    summary: (r.summary ?? "").trim(),
    occurredAt: r.occurredAt ?? "",
    actorName: (r.actorName ?? "").trim() || "System",
    taskTitle: (r.taskTitle ?? "")?.trim() || null,
    projectName: (r.projectName ?? "")?.trim() || null,
  }));
}

/* ---------- Presence ---------- */
export interface PresenceEntry {
  userId: number;
  userName: string;
  email: string | null;
  isLogin: boolean;
  hasActiveSession: boolean;
  activeSince: string | null;
}
export async function fetchPresence(): Promise<PresenceEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.PRESENCE());
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    email: (r.email ?? "")?.trim() || null,
    isLogin: Number(r.isLogin) === 1,
    hasActiveSession: Number(r.hasActiveSession) === 1,
    activeSince: r.activeSince ?? null,
  }));
}

/* ---------- Timesheet (per user per day) ---------- */
export interface TimesheetRow {
  userId: number;
  userName: string;
  day: string;
  loggedHours: number;
}
export async function fetchTimesheet(params: { fromDate: string; toDate: string; projectId?: number | null }): Promise<TimesheetRow[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.TIMESHEET(params.fromDate, params.toDate, params.projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    day: r.day ?? "",
    loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
  }));
}

/* ---------- Deadline Adherence ---------- */
export interface DeadlineEntry {
  taskId: number;
  title: string;
  projectName: string | null;
  dueDate: string | null;
  completedAt: string | null;
  onTime: boolean | null;
  daysDiff: number | null;
}
export async function fetchDeadlineAdherence(params: { fromDate: string; toDate: string; projectId?: number | null }): Promise<DeadlineEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.DEADLINE_ADHERENCE(params.fromDate, params.toDate, params.projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    taskId: Number(r.taskId),
    title: (r.title ?? "").trim() || `Task ${r.taskId}`,
    projectName: (r.projectName ?? "")?.trim() || null,
    dueDate: r.dueDate ?? null,
    completedAt: r.completedAt ?? null,
    onTime: r.onTime == null ? null : Number(r.onTime) === 1,
    daysDiff: r.daysDiff == null ? null : Number(r.daysDiff),
  }));
}

/* ---------- Change History ---------- */
export interface ChangeHistoryEntry {
  historyId: number;
  occurredAt: string;
  actorName: string;
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
  taskTitle: string | null;
  projectName: string | null;
}
export async function fetchChangeHistory(params: { fromDate: string; toDate: string; projectId?: number | null }): Promise<ChangeHistoryEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.CHANGE_HISTORY(params.fromDate, params.toDate, params.projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    historyId: Number(r.historyId),
    occurredAt: r.occurredAt ?? "",
    actorName: (r.actorName ?? "").trim() || "System",
    fieldName: (r.fieldName ?? "").trim() || "field",
    oldValue: r.oldValue ?? null,
    newValue: r.newValue ?? null,
    taskTitle: (r.taskTitle ?? "")?.trim() || null,
    projectName: (r.projectName ?? "")?.trim() || null,
  }));
}

/* ---------- Individual Scorecard ---------- */
export interface ScorecardEntry {
  userId: number;
  userName: string;
  email: string | null;
  assignedTasks: number;
  completedTasks: number;
  loggedHours: number;
  activityCount: number;
}
export async function fetchScorecard(params: { fromDate: string; toDate: string; projectId?: number | null }): Promise<ScorecardEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.SCORECARD(params.fromDate, params.toDate, params.projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    email: (r.email ?? "")?.trim() || null,
    assignedTasks: Number(r.assignedTasks) || 0,
    completedTasks: Number(r.completedTasks) || 0,
    loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
    activityCount: Number(r.activityCount) || 0,
  }));
}

/* ---------- Working vs Break/Lunch ---------- */
export interface WorkBreakEntry {
  userId: number;
  userName: string;
  sessions: number;
  workingHours: number;
  breakHours: number;
  lunchHours: number;
}
export async function fetchWorkBreak(params: { fromDate: string; toDate: string }): Promise<WorkBreakEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.WORK_BREAK(params.fromDate, params.toDate));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    sessions: Number(r.sessions) || 0,
    workingHours: (Number(r.workingSeconds) || 0) / 3600,
    breakHours: (Number(r.breakSeconds) || 0) / 3600,
    lunchHours: (Number(r.lunchSeconds) || 0) / 3600,
  }));
}

/* ---------- Project Progress ---------- */
export interface ProjectProgressEntry {
  projectId: number;
  projectName: string;
  status: string;
  taskCount: number;
  completedCount: number;
  estimatedHours: number;
  loggedHours: number;
  progress: number;
}
export async function fetchProjectProgress(projectId?: number | null): Promise<ProjectProgressEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.PROJECT_PROGRESS(projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const taskCount = Number(r.taskCount) || 0;
    const completedCount = Number(r.completedCount) || 0;
    return {
      projectId: Number(r.projectId),
      projectName: (r.projectName ?? "").trim() || `Project ${r.projectId}`,
      status: (r.status ?? "").trim() || "—",
      taskCount,
      completedCount,
      estimatedHours: Number(r.estimatedHours) || 0,
      loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
      progress: taskCount > 0 ? Math.round((completedCount / taskCount) * 100) : 0,
    };
  });
}

/* ---------- Utilization ---------- */
export interface UtilizationEntry {
  userId: number;
  userName: string;
  sessions: number;
  workingHours: number;
  loggedHours: number;
  utilizationPct: number;
}
export async function fetchUtilization(params: { fromDate: string; toDate: string }): Promise<UtilizationEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.UTILIZATION(params.fromDate, params.toDate));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const workingHours = (Number(r.workingSeconds) || 0) / 3600;
    const loggedHours = (Number(r.loggedSeconds) || 0) / 3600;
    return {
      userId: Number(r.userId),
      userName: (r.userName ?? "").trim() || `User ${r.userId}`,
      sessions: Number(r.sessions) || 0,
      workingHours,
      loggedHours,
      utilizationPct: workingHours > 0 ? Math.round((loggedHours / workingHours) * 100) : 0,
    };
  });
}

/* ---------- Idle / Break Analysis ---------- */
export interface IdleBreakEntry {
  userId: number;
  userName: string;
  sessions: number;
  workingHours: number;
  breakHours: number;
  lunchHours: number;
  idleHours: number;
  idlePct: number;
}
export async function fetchIdleBreak(params: { fromDate: string; toDate: string }): Promise<IdleBreakEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.IDLE_BREAK(params.fromDate, params.toDate));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const workingHours = (Number(r.workingSeconds) || 0) / 3600;
    const breakHours = (Number(r.breakSeconds) || 0) / 3600;
    const lunchHours = (Number(r.lunchSeconds) || 0) / 3600;
    const idleHours = breakHours + lunchHours;
    const denom = workingHours + idleHours;
    return {
      userId: Number(r.userId),
      userName: (r.userName ?? "").trim() || `User ${r.userId}`,
      sessions: Number(r.sessions) || 0,
      workingHours,
      breakHours,
      lunchHours,
      idleHours,
      idlePct: denom > 0 ? Math.round((idleHours / denom) * 100) : 0,
    };
  });
}

/* ---------- Late / Short-day ---------- */
export interface LateShortEntry {
  sessionId: number;
  userId: number;
  userName: string;
  sessionDate: string | null;
  checkInTime: string | null;
  workingHours: number;
  isLate: boolean;
  lateMinutes: number;
  isShort: boolean;
}
export async function fetchLateShort(params: {
  fromDate: string;
  toDate: string;
  shiftStart?: string;
  standardHours?: number;
}): Promise<LateShortEntry[]> {
  const rows = await get<any[]>(
    API_CONFIG.REPORTS.LATE_SHORT(params.fromDate, params.toDate, params.shiftStart, params.standardHours)
  );
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    sessionId: Number(r.sessionId),
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    sessionDate: r.sessionDate ?? null,
    checkInTime: r.checkInTime ?? null,
    workingHours: (Number(r.workingSeconds) || 0) / 3600,
    isLate: Number(r.isLate) === 1,
    lateMinutes: Number(r.lateMinutes) || 0,
    isShort: Number(r.isShort) === 1,
  }));
}

/* ---------- Budget Burn ---------- */
export interface BudgetBurnEntry {
  projectId: number;
  projectName: string;
  clientName: string | null;
  budget: number;
  spent: number;
  remaining: number;
  loggedHours: number;
  burnPct: number;
}
export async function fetchBudgetBurn(projectId?: number | null): Promise<BudgetBurnEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.BUDGET_BURN(projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const budget = Number(r.budget) || 0;
    const spent = Number(r.spent) || 0;
    return {
      projectId: Number(r.projectId),
      projectName: (r.projectName ?? "").trim() || `Project ${r.projectId}`,
      clientName: (r.clientName ?? "")?.trim() || null,
      budget,
      spent,
      remaining: Number(r.remaining) || 0,
      loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
      burnPct: budget > 0 ? Math.round((spent / budget) * 100) : 0,
    };
  });
}

/* ---------- Team Performance ---------- */
export interface TeamPerformanceEntry {
  teamId: number;
  teamName: string;
  memberCount: number;
  assignedTasks: number;
  completedTasks: number;
  loggedHours: number;
  activityCount: number;
  completionPct: number;
}
export async function fetchTeamPerformance(params: { fromDate: string; toDate: string }): Promise<TeamPerformanceEntry[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.TEAM_PERFORMANCE(params.fromDate, params.toDate));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const assigned = Number(r.assignedTasks) || 0;
    const completed = Number(r.completedTasks) || 0;
    return {
      teamId: Number(r.teamId),
      teamName: (r.teamName ?? "").trim() || `Team ${r.teamId}`,
      memberCount: Number(r.memberCount) || 0,
      assignedTasks: assigned,
      completedTasks: completed,
      loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
      activityCount: Number(r.activityCount) || 0,
      completionPct: assigned > 0 ? Math.round((completed / assigned) * 100) : 0,
    };
  });
}

/* ==================== Detail drawers ==================== */

/* ---------- Member detail (per-project time) ---------- */
export interface MemberProjectRow {
  projectId: number;
  projectName: string;
  tasksWorked: number;
  loggedHours: number;
}
export async function fetchMemberDetail(params: {
  userId: number;
  fromDate: string;
  toDate: string;
}): Promise<MemberProjectRow[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.MEMBER_DETAIL(params.userId, params.fromDate, params.toDate));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    projectId: Number(r.projectId),
    projectName: (r.projectName ?? "").trim() || `Project ${r.projectId}`,
    tasksWorked: Number(r.tasksWorked) || 0,
    loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
  }));
}

/* ---------- Project detail (per-member breakdown) ---------- */
export interface ProjectMemberRow {
  userId: number;
  userName: string;
  assignedTasks: number;
  completedTasks: number;
  loggedHours: number;
}
export async function fetchProjectDetail(projectId: number): Promise<ProjectMemberRow[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.PROJECT_DETAIL(projectId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    assignedTasks: Number(r.assignedTasks) || 0,
    completedTasks: Number(r.completedTasks) || 0,
    loggedHours: (Number(r.loggedSeconds) || 0) / 3600,
  }));
}

/* ---------- Task detail (history trail) ---------- */
export interface TaskHistoryRow {
  historyId: number;
  occurredAt: string;
  eventType: string;
  actorName: string;
  fieldName: string | null;
  oldValue: string | null;
  newValue: string | null;
  title: string | null;
  summary: string | null;
}
export async function fetchTaskDetail(taskId: number): Promise<TaskHistoryRow[]> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.TASK_DETAIL(taskId));
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    historyId: Number(r.historyId),
    occurredAt: r.occurredAt ?? "",
    eventType: (r.eventType ?? "").trim() || "Activity",
    actorName: (r.actorName ?? "").trim() || "System",
    fieldName: (r.fieldName ?? "")?.trim() || null,
    oldValue: r.oldValue ?? null,
    newValue: r.newValue ?? null,
    title: (r.title ?? "")?.trim() || null,
    summary: (r.summary ?? "")?.trim() || null,
  }));
}

/* ---------- Session detail ---------- */
export interface SessionDetail {
  sessionId: number;
  userId: number;
  userName: string;
  sessionDate: string | null;
  checkInTime: string | null;
  checkOutTime: string | null;
  workingHours: number;
  breakHours: number;
  lunchHours: number;
  status: string;
  currentActivity: string | null;
}
export async function fetchSessionDetail(sessionId: number): Promise<SessionDetail | null> {
  const rows = await get<any[]>(API_CONFIG.REPORTS.SESSION_DETAIL(sessionId));
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const r = rows[0];
  return {
    sessionId: Number(r.sessionId),
    userId: Number(r.userId),
    userName: (r.userName ?? "").trim() || `User ${r.userId}`,
    sessionDate: r.sessionDate ?? null,
    checkInTime: r.checkInTime ?? null,
    checkOutTime: r.checkOutTime ?? null,
    workingHours: (Number(r.workingSeconds) || 0) / 3600,
    breakHours: (Number(r.breakSeconds) || 0) / 3600,
    lunchHours: (Number(r.lunchSeconds) || 0) / 3600,
    status: (r.status ?? "").trim() || "—",
    currentActivity: (r.currentActivity ?? "")?.trim() || null,
  };
}
