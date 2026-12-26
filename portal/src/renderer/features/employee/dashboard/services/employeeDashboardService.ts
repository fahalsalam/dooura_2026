// employeeDashboardApi.ts
import { apiClient } from "@/services/api-client";
import { apiService } from "@/services/api";
import type { DashTask } from "@/pages/AdminDashboard/dashboardData";

function userIdParams(userId?: number | null): { userId: number } | undefined {
  if (userId == null || !Number.isFinite(userId) || userId <= 0) return undefined;
  return { userId };
}

function optionalUserConfig(userId?: number | null) {
  const p = userIdParams(userId);
  return p ? { params: p } : undefined;
}

/** Prefer the selected employee; fall back to the signed-in user. */
function resolveUserId(userId?: number | null): number | null {
  const fromArg = userIdParams(userId)?.userId;
  if (fromArg != null) return fromArg;
  const current = apiService.getCurrentUserId?.() ?? apiService.getUserData()?.userId;
  if (current != null && Number.isFinite(Number(current)) && Number(current) > 0) {
    return Number(current);
  }
  return null;
}

export const getEmployeeDashboardCards = async (userId?: number | null) => {
  const { data } = await apiClient.get("/getEmployeeDashboardCards", optionalUserConfig(userId));
  return data;
};

export interface EmployeeDashboardListResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors: unknown;
  timestamp?: string;
  statusCode?: number;
  traceId?: string;
}

function toYmd(value: unknown): string {
  if (value == null || value === "") return new Date().toISOString().slice(0, 10);
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function mapEmployeeApiStatusToDash(raw: unknown): DashTask["status"] {
  const s = String(raw ?? "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-");
  const map: Record<string, DashTask["status"]> = {
    planned: "todo",
    pending: "todo",
    "to-do": "todo",
    todo: "todo",
    "in-progress": "in-progress",
    paused: "paused",
    review: "review",
    delayed: "delayed",
    overdue: "delayed",
    blocked: "blocked",
    complete: "complete",
    completed: "complete",
    done: "complete",
  };
  return map[s] ?? "todo";
}

function mapEmployeeApiPriorityToDash(raw: unknown): DashTask["priority"] {
  const p = String(raw ?? "").toLowerCase();
  if (p === "low") return "low";
  if (p === "high") return "high";
  if (p === "critical" || p === "urgent") return "critical";
  return "medium";
}

export function mapEmployeeApiTaskToDashTask(task: Record<string, unknown>): DashTask {
  const taskId =
    task.TaskAID ??
    task.TaskID ??
    task.taskAId ??
    task.taskId ??
    task.taskID ??
    task.id ??
    Date.now();
  const title = task.Title ?? task.title ?? "Untitled task";
  const statusRaw = task.Status ?? task.status ?? task.taskstatus;
  const priorityRaw = task.Priority ?? task.priority ?? task.taskPriority;
  const startRaw =
    task.StartDate ?? task.startDate ?? task.CreatedAt ?? task.createdAt ?? task.created_at;
  const dueRaw = task.DueDate ?? task.dueDate ?? task.due_date ?? startRaw;
  const projectId = task.ProjectID ?? task.projectId ?? task.projectID ?? "";
  const projectNameRaw =
    task.ProjectName ?? task.projectName ?? task.ProjectTitle ?? task.projectTitle ?? "";
  const assigneeName =
    task.AssigneeName ?? task.assigneeName ?? task.AssigneeFullName ?? task.assigneeFullName ?? "";
  const assigneeId =
    task.AssigneeId ?? task.assigneeId ?? task.AssigneeUserId ?? task.assigneeUserId ?? "";

  const estimated =
    typeof task.EstimatedHours === "number"
      ? task.EstimatedHours
      : typeof task.estimatedHours === "number"
        ? task.estimatedHours
        : Number(task.EstimatedHours ?? task.estimatedHours ?? 0) || 0;

  const hours =
    typeof task.ActualHours === "number"
      ? task.ActualHours
      : typeof task.actualHours === "number"
        ? task.actualHours
        : Number(task.ActualHours ?? task.actualHours ?? task.HoursLogged ?? task.hoursLogged ?? 0) ||
          0;

  let progress =
    typeof task.progress === "number" && Number.isFinite(task.progress) ? task.progress : NaN;
  if (!Number.isFinite(progress)) {
    const st = mapEmployeeApiStatusToDash(statusRaw);
    if (st === "complete") progress = 100;
    else if (st === "in-progress") progress = 50;
    else progress = 0;
  }

  let deps: string[] = [];
  try {
    const rawDeps = task.DependenciesJson ?? task.dependenciesJson;
    if (typeof rawDeps === "string" && rawDeps.trim()) {
      const parsed = JSON.parse(rawDeps) as unknown;
      if (Array.isArray(parsed)) deps = parsed.map((x) => String(x));
    }
  } catch {
    deps = [];
  }

  const projectKey = projectId !== "" && projectId != null ? String(projectId) : "";
  const projectName =
    typeof projectNameRaw === "string" && projectNameRaw.trim() ? projectNameRaw.trim() : undefined;

  return {
    id: String(taskId),
    title: String(title),
    project: projectKey || "—",
    projectName,
    assignee: String(assigneeName || assigneeId || ""),
    status: mapEmployeeApiStatusToDash(statusRaw),
    priority: mapEmployeeApiPriorityToDash(priorityRaw),
    progress: Math.min(100, Math.max(0, progress)),
    dueDate: toYmd(dueRaw),
    startDate: toYmd(startRaw),
    hours,
    estimated,
    deps,
  };
}

/**
 * Selected-employee task list via TaskManagement `getAssignedTasks?userId=`.
 * Replaces the older EmployeeDashboard `getEmployeeMyTasks` feed.
 */
export const getEmployeeMyTasks = async (userId?: number | null): Promise<DashTask[]> => {
  const uid = resolveUserId(userId);
  if (uid == null) return [];

  const { data } = await apiClient.get<EmployeeDashboardListResponse<unknown[]>>(
    "/getAssignedTasks",
    { params: { userId: uid } }
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((row) =>
    mapEmployeeApiTaskToDashTask(row as Record<string, unknown>)
  );
};

/** Normalized row for employee dashboard “Assigned projects” cards */
export interface EmployeeAssignedProject {
  id: string;
  projectName: string;
  status: DashTask["status"];
  priority: DashTask["priority"];
  dueDate: string;
  progress: number;
  assignedTaskCount: number;
  completedTaskCount: number;
}

function mapAssignedProjectRow(row: Record<string, unknown>): EmployeeAssignedProject {
  const projectId =
    row.projectId ?? row.projectID ?? row.ProjectID ?? row.projectAId ?? row.ProjectAID;
  const id = projectId != null && projectId !== "" ? String(projectId) : "";
  const projectNameRaw =
    row.projectName ?? row.ProjectName ?? row.projectTitle ?? row.ProjectTitle ?? "";
  const projectName =
    typeof projectNameRaw === "string" && projectNameRaw.trim()
      ? projectNameRaw.trim()
      : "Untitled project";
  const statusRaw = row.status ?? row.Status ?? row.projectStatus;
  const priorityRaw = row.priority ?? row.Priority;
  const dueRaw = row.dueDateEnd ?? row.DueDateEnd ?? row.dueDate ?? row.DueDate;
  const progressRaw = row.progress ?? row.Progress;
  let progress = typeof progressRaw === "number" ? progressRaw : Number(progressRaw);
  if (!Number.isFinite(progress)) progress = 0;
  progress = Math.min(100, Math.max(0, progress));

  const assignedTaskCount =
    typeof row.assignedTaskCount === "number"
      ? row.assignedTaskCount
      : Number(row.assignedTaskCount ?? row.AssignedTaskCount ?? 0) || 0;
  const completedTaskCount =
    typeof row.completedTaskCount === "number"
      ? row.completedTaskCount
      : Number(row.completedTaskCount ?? row.CompletedTaskCount ?? 0) || 0;

  return {
    id: id || String(row.projectAId ?? row.ProjectAID ?? ""),
    projectName,
    status: mapEmployeeApiStatusToDash(statusRaw),
    priority: mapEmployeeApiPriorityToDash(priorityRaw),
    dueDate: toYmd(dueRaw),
    progress,
    assignedTaskCount,
    completedTaskCount,
  };
}

function projectsFromAssignedTasks(tasks: DashTask[]): EmployeeAssignedProject[] {
  const groups = new Map<
    string,
    { projectName: string; tasks: DashTask[] }
  >();

  for (const task of tasks) {
    const key =
      (task.project && task.project !== "—" ? task.project : "") ||
      task.projectName ||
      task.id;
    const projectName = task.projectName?.trim() || task.project || "Untitled project";
    const existing = groups.get(key);
    if (existing) existing.tasks.push(task);
    else groups.set(key, { projectName, tasks: [task] });
  }

  return [...groups.entries()].map(([id, group]) => {
    const completedTaskCount = group.tasks.filter((t) => t.status === "complete").length;
    const assignedTaskCount = group.tasks.length;
    const progress =
      assignedTaskCount > 0
        ? Math.round(
            group.tasks.reduce((sum, t) => sum + (t.progress || 0), 0) / assignedTaskCount
          )
        : 0;
    const dueDate = group.tasks
      .map((t) => t.dueDate)
      .filter(Boolean)
      .sort()[0];
    const statusPriority: DashTask["status"][] = [
      "delayed",
      "blocked",
      "in-progress",
      "paused",
      "review",
      "todo",
      "complete",
    ];
    const status =
      statusPriority.find((s) => group.tasks.some((t) => t.status === s)) ?? "todo";
    const priorityRank: DashTask["priority"][] = ["critical", "high", "medium", "low"];
    const priority =
      priorityRank.find((p) => group.tasks.some((t) => t.priority === p)) ?? "medium";

    return {
      id,
      projectName: group.projectName,
      status,
      priority,
      dueDate: dueDate || toYmd(null),
      progress: Math.min(100, Math.max(0, progress)),
      assignedTaskCount,
      completedTaskCount,
    };
  });
}

/**
 * Employee projects from `getManagementProjectPortfolio`, scoped to projects
 * that appear on the selected employee's `getAssignedTasks` list.
 */
export const getEmployeeAssignedProjects = async (
  userId?: number | null
): Promise<EmployeeAssignedProject[]> => {
  const uid = resolveUserId(userId);
  const tasks = uid != null ? await getEmployeeMyTasks(uid) : [];
  const fromTasks = projectsFromAssignedTasks(tasks);

  const { data } = await apiClient.get<EmployeeDashboardListResponse<unknown[]>>(
    "/getManagementProjectPortfolio"
  );

  if (!data?.success || !Array.isArray(data.data) || data.data.length === 0) {
    return fromTasks;
  }

  const taskProjectIds = new Set(
    fromTasks.map((p) => p.id).filter((id) => id && id !== "—")
  );
  const taskProjectNames = new Set(
    fromTasks.map((p) => p.projectName.trim().toLowerCase()).filter(Boolean)
  );

  const portfolioMapped = data.data
    .map((row) => {
      const r = row as Record<string, unknown>;
      const mapped = mapAssignedProjectRow({
        ...r,
        projectId: r.projectId ?? r.ProjectID ?? r.projectCode ?? r.ProjectCode,
        projectName: r.projectName ?? r.ProjectName,
        status: r.status ?? r.Status,
        priority: r.priority ?? r.Priority ?? r.risk ?? r.Risk,
        dueDate: r.dueDate ?? r.DueDate ?? r.dueDateEnd ?? r.DueDateEnd,
        progress: r.progress ?? r.Progress ?? r.progressPct ?? r.ProgressPct,
        assignedTaskCount: r.assignedTaskCount ?? r.AssignedTaskCount,
        completedTaskCount: r.completedTaskCount ?? r.CompletedTaskCount,
      });
      return { mapped, raw: r };
    })
    .filter(({ mapped, raw }) => {
      // Scope portfolio to projects that appear on this employee's assigned tasks.
      if (taskProjectIds.size === 0 && taskProjectNames.size === 0) return false;
      const rawId = String(
        raw.projectId ?? raw.ProjectID ?? raw.projectCode ?? raw.ProjectCode ?? ""
      ).trim();
      const rawName = String(raw.projectName ?? raw.ProjectName ?? "")
        .trim()
        .toLowerCase();
      return (
        (rawId !== "" && taskProjectIds.has(rawId)) ||
        (mapped.id !== "" && taskProjectIds.has(mapped.id)) ||
        (rawName !== "" && taskProjectNames.has(rawName))
      );
    })
    .map(({ mapped }) => {
      const taskMatch = fromTasks.find(
        (t) =>
          t.id === mapped.id ||
          t.projectName.trim().toLowerCase() === mapped.projectName.trim().toLowerCase()
      );
      if (!taskMatch) return mapped;
      return {
        ...mapped,
        assignedTaskCount:
          mapped.assignedTaskCount > 0
            ? mapped.assignedTaskCount
            : taskMatch.assignedTaskCount,
        completedTaskCount:
          mapped.completedTaskCount > 0
            ? mapped.completedTaskCount
            : taskMatch.completedTaskCount,
        progress: mapped.progress > 0 ? mapped.progress : taskMatch.progress,
        dueDate: mapped.dueDate || taskMatch.dueDate,
      };
    });

  // If portfolio couldn't be matched to this employee, show task-derived projects.
  if (portfolioMapped.length === 0) return fromTasks;
  return portfolioMapped;
};

/** Normalized row for employee dashboard activity stream */
export interface EmployeeActivityStreamItem {
  id: string;
  actorUserName: string;
  title: string;
  summary: string;
  taskTitle: string;
  occurredAt: string;
  eventType: string;
}

function mapActivityStreamRow(row: Record<string, unknown>): EmployeeActivityStreamItem {
  const id = String(
    row.historyId ?? row.HistoryId ?? row.activityId ?? row.ActivityId ?? row.id ?? ""
  );
  const actorUserName =
    String(
      row.actorUserName ??
        row.ActorUserName ??
        row.userName ??
        row.UserName ??
        row.employeeName ??
        row.EmployeeName ??
        ""
    ).trim() || "Unknown";
  const title =
    String(
      row.title ?? row.Title ?? row.action ?? row.Action ?? row.eventType ?? row.EventType ?? "Activity"
    ).trim() || "Activity";
  const summary = String(
    row.summary ?? row.Summary ?? row.description ?? row.Description ?? row.message ?? row.Message ?? ""
  ).trim();
  const taskTitle = String(
    row.taskTitle ?? row.TaskTitle ?? row.taskName ?? row.TaskName ?? ""
  ).trim();
  const occurredAt = String(
    row.occurredAt ??
      row.OccurredAt ??
      row.createdAt ??
      row.CreatedAt ??
      row.timestamp ??
      row.Timestamp ??
      ""
  );
  const eventType = String(row.eventType ?? row.EventType ?? row.action ?? row.Action ?? "").trim();

  return {
    id,
    actorUserName,
    title,
    summary,
    taskTitle,
    occurredAt,
    eventType,
  };
}

function normalizeListPayload(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    const o = data as Record<string, unknown>;
    for (const key of ["items", "rows", "activities", "records", "data"]) {
      if (Array.isArray(o[key])) return o[key] as unknown[];
    }
  }
  return [];
}

function normalizeObjectPayload(data: unknown): Record<string, unknown> | null {
  if (data == null) return null;
  if (Array.isArray(data)) {
    const first = data[0];
    return first && typeof first === "object"
      ? (first as Record<string, unknown>)
      : null;
  }
  if (typeof data === "object") return data as Record<string, unknown>;
  return null;
}

/**
 * Employee activity feed — swagger: GET /getEmployeeActivityStream?userId=
 */
export const getEmployeeActivityStream = async (
  userId?: number | null
): Promise<EmployeeActivityStreamItem[]> => {
  const uid = resolveUserId(userId);
  const { data } = await apiClient.get<EmployeeDashboardListResponse<unknown>>(
    "/getEmployeeActivityStream",
    uid != null ? { params: { userId: uid } } : undefined
  );
  if (!data?.success) return [];
  const rows = normalizeListPayload(data.data);
  return rows.map((row, index) => {
    const item = mapActivityStreamRow(row as Record<string, unknown>);
    return { ...item, id: item.id || `activity-${index}` };
  });
};

/** Normalized row for employee dashboard "Tasks on review" panel */
export interface EmployeeTaskOnReview {
  id: string;
  title: string;
  project: string;
  dueDate: string;
  priority: DashTask["priority"];
  waitingDays: number;
  progress: number;
}

function mapEmployeeTaskOnReviewRow(
  row: Record<string, unknown>
): EmployeeTaskOnReview {
  const taskAId =
    row.taskAId ??
    row.TaskAID ??
    row.taskId ??
    row.TaskID ??
    row.id ??
    "";
  const title = String(row.title ?? row.Title ?? "Untitled task").trim() || "Untitled task";
  const projectName =
    String(row.projectName ?? row.ProjectName ?? row.project ?? row.ProjectID ?? "—").trim() ||
    "—";
  const dueDateRaw = row.dueDate ?? row.DueDate ?? row.due_date ?? row.dueDateEnd ?? row.DueDateEnd;
  const createdAtRaw = row.createdAt ?? row.CreatedAt ?? row.created_at;
  const priorityRaw = row.priority ?? row.Priority;
  const progressRaw = row.progress ?? row.Progress;
  const createdAtDate = createdAtRaw ? new Date(String(createdAtRaw)) : null;
  const now = new Date();
  const waitingDays =
    createdAtDate && !Number.isNaN(createdAtDate.getTime())
      ? Math.max(0, Math.floor((now.getTime() - createdAtDate.getTime()) / 86400000))
      : 0;
  const parsedProgress = Number(progressRaw ?? 0);
  const progress =
    Number.isFinite(parsedProgress) && parsedProgress >= 0
      ? Math.min(100, parsedProgress)
      : 0;

  return {
    id: String(taskAId),
    title,
    project: projectName,
    dueDate: toYmd(dueDateRaw),
    priority: mapEmployeeApiPriorityToDash(priorityRaw),
    waitingDays,
    progress,
  };
}

export const getEmployeeTasksOnReview = async (
  userId?: number | null
): Promise<EmployeeTaskOnReview[]> => {
  const { data } = await apiClient.get<EmployeeDashboardListResponse<unknown[]>>(
    "/getEmployeeTasksOnReview",
    optionalUserConfig(userId)
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((row, index) => {
    const mapped = mapEmployeeTaskOnReviewRow(row as Record<string, unknown>);
    return {
      ...mapped,
      id: mapped.id || `review-task-${index}`,
    };
  });
};

/**
 * "Tasks on rework" (SP_EmployeeDashboard flag 807). Same columns as the review
 * feed, so the row shape is reused. `waitingDays` here = days since the task was
 * flagged for rework (from createdAt). The SP does not return a rework round or
 * reviewer feedback, so the panel shows only what the DB actually has.
 */
export type EmployeeTaskOnRework = EmployeeTaskOnReview;

export const getEmployeeTasksOnRework = async (
  userId?: number | null
): Promise<EmployeeTaskOnRework[]> => {
  const { data } = await apiClient.get<EmployeeDashboardListResponse<unknown[]>>(
    "/getEmployeeTasksOnRework",
    optionalUserConfig(userId)
  );
  if (!data?.success || !Array.isArray(data.data)) return [];
  return data.data.map((row, index) => {
    const mapped = mapEmployeeTaskOnReviewRow(row as Record<string, unknown>);
    return {
      ...mapped,
      id: mapped.id || `rework-task-${index}`,
    };
  });
};

/** Live "Performance" metrics for the employee dashboard (SP_EmployeePerformance). */
export interface EmployeePerformance {
  utilizationPct: number;
  tasksCompleted: number;
  avgCycleTimeDays: number;
  weeklyFocusHours: number[]; // [Mon, Tue, Wed, Thu, Fri, Sat, Sun]
  weeklyTargetHours: number;
  totalWeekFocusHours: number;
}

function mapEmployeePerformance(d: Record<string, unknown>): EmployeePerformance {
  const n = (v: unknown): number => {
    const x = Number(v);
    return Number.isFinite(x) ? x : 0;
  };

  // Prefer explicit Mon–Sun fields; fall back to a weeklyHours / focusHours array.
  const weeklyArrayRaw = d.weeklyFocusHours ?? d.WeeklyFocusHours ?? d.focusHours ?? d.FocusHours;
  const weeklyFromArray = Array.isArray(weeklyArrayRaw)
    ? weeklyArrayRaw.map((x) => n(x))
    : null;

  const weeklyFocusHours = weeklyFromArray && weeklyFromArray.length >= 7
    ? weeklyFromArray.slice(0, 7)
    : [
        n(d.focusMon ?? d.FocusMon ?? d.mon ?? d.Mon),
        n(d.focusTue ?? d.FocusTue ?? d.tue ?? d.Tue),
        n(d.focusWed ?? d.FocusWed ?? d.wed ?? d.Wed),
        n(d.focusThu ?? d.FocusThu ?? d.thu ?? d.Thu),
        n(d.focusFri ?? d.FocusFri ?? d.fri ?? d.Fri),
        n(d.focusSat ?? d.FocusSat ?? d.sat ?? d.Sat),
        n(d.focusSun ?? d.FocusSun ?? d.sun ?? d.Sun),
      ];

  return {
    utilizationPct: Math.min(
      100,
      Math.max(0, n(d.utilizationPct ?? d.UtilizationPct ?? d.utilization ?? d.Utilization))
    ),
    tasksCompleted: n(
      d.tasksCompleted ?? d.TasksCompleted ?? d.completedTasks ?? d.CompletedTasks
    ),
    avgCycleTimeDays: n(
      d.avgCycleTimeDays ?? d.AvgCycleTimeDays ?? d.avgCycleDays ?? d.AvgCycleDays
    ),
    weeklyFocusHours,
    weeklyTargetHours:
      n(d.weeklyTargetHours ?? d.WeeklyTargetHours ?? d.targetHours ?? d.TargetHours) || 48,
    totalWeekFocusHours: n(
      d.totalWeekFocusHours ??
        d.TotalWeekFocusHours ??
        d.weekFocusHours ??
        d.WeekFocusHours ??
        weeklyFocusHours.reduce((a, b) => a + b, 0)
    ),
  };
}

/**
 * Employee performance card — swagger: GET /getEmployeePerformance
 * (also sends userId when available so admin can view a selected employee)
 */
export const getEmployeePerformance = async (
  userId?: number | null
): Promise<EmployeePerformance | null> => {
  const uid = resolveUserId(userId);
  const { data } = await apiClient.get<EmployeeDashboardListResponse<unknown>>(
    "/getEmployeePerformance",
    uid != null ? { params: { userId: uid } } : undefined
  );
  if (!data?.success || data.data == null) return null;
  const row = normalizeObjectPayload(data.data);
  if (!row) return null;
  return mapEmployeePerformance(row);
};

/** Upcoming meeting card for the employee dashboard. */
export interface EmployeeUpcomingMeeting {
  id: string;
  title: string;
  meetingDate: string;
  meetingTime: string;
  projectId: number;
  projectName: string;
  meetingUrl: string | null;
  notes: string;
  participantCount: number;
  /** True when the viewed user is listed as a participant. */
  involvesUser: boolean;
}

function startOfLocalDay(d = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function parseMeetingDay(raw: unknown): Date | null {
  if (raw == null || raw === "") return null;
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    const [y, m, d] = raw.trim().split("-").map(Number);
    const local = new Date(y, m - 1, d);
    return Number.isNaN(local.getTime()) ? null : local;
  }
  const parsed = new Date(String(raw));
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

function formatMeetingTime(raw: unknown): string {
  if (raw == null || raw === "") return "";
  const s = String(raw).trim();
  // "HH:mm" / "HH:mm:ss"
  const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (m) {
    const h = Number(m[1]);
    const min = m[2];
    const ampm = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 || 12;
    return `${h12}:${min} ${ampm}`;
  }
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit", hour12: true });
}

function readMeetingParticipants(
  row: Record<string, unknown>
): Array<{ userId: number; name: string }> {
  const raw =
    row.participants ??
    row.Participants ??
    row.participantsJson ??
    row.ParticipantsJson ??
    "[]";
  try {
    const list = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(list)) return [];
    return list
      .map((p) => {
        const item = p as Record<string, unknown>;
        return {
          userId: Number(item.userId ?? item.UserId ?? 0),
          name: String(
            item.name ??
              item.Name ??
              item.userName ??
              item.UserName ??
              item.fullName ??
              item.FullName ??
              ""
          ).trim(),
        };
      })
      .filter((p) => Number.isFinite(p.userId) && p.userId > 0);
  } catch {
    return [];
  }
}

function mapUpcomingMeetingRow(
  row: Record<string, unknown>,
  projectName: string,
  userId: number
): EmployeeUpcomingMeeting | null {
  const meetingId = row.meetingId ?? row.MeetingId ?? row.id ?? row.Id;
  if (meetingId == null || meetingId === "") return null;

  const day = parseMeetingDay(row.meetingDate ?? row.MeetingDate);
  if (!day) return null;
  if (day.getTime() < startOfLocalDay().getTime()) return null;

  const participants = readMeetingParticipants(row);
  const involvesUser =
    participants.length === 0
      ? true
      : participants.some((p) => p.userId === userId);

  // Prefer meetings that include the employee; keep project meetings when
  // participant lists are missing (common for older rows).
  if (participants.length > 0 && !involvesUser) return null;

  const projectId = Number(row.projectId ?? row.ProjectID ?? row.ProjectId ?? 0);
  const title = String(row.title ?? row.Title ?? "").trim() || "Untitled meeting";
  const urlRaw = String(row.meetingUrl ?? row.MeetingUrl ?? "").trim();
  const meetingUrl = /^https?:\/\//i.test(urlRaw) ? urlRaw : null;

  return {
    id: String(meetingId),
    title,
    meetingDate: toYmd(day),
    meetingTime: formatMeetingTime(row.meetingTime ?? row.MeetingTime),
    projectId: Number.isFinite(projectId) ? projectId : 0,
    projectName:
      String(row.projectName ?? row.ProjectName ?? "").trim() || projectName,
    meetingUrl,
    notes: String(row.notes ?? row.Notes ?? "").trim(),
    participantCount: participants.length,
    involvesUser,
  };
}

function meetingSortKey(m: EmployeeUpcomingMeeting): number {
  const day = parseMeetingDay(m.meetingDate);
  const base = day?.getTime() ?? 0;
  const timeMatch = m.meetingTime.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!timeMatch) return base;
  let h = Number(timeMatch[1]);
  const min = Number(timeMatch[2]);
  const ap = (timeMatch[3] || "").toUpperCase();
  if (ap === "PM" && h < 12) h += 12;
  if (ap === "AM" && h === 12) h = 0;
  return base + h * 3600000 + min * 60000;
}

/**
 * Upcoming meetings for an employee: `getTaskMeetings` on their assigned
 * projects, filtered to today onward.
 */
export const getEmployeeUpcomingMeetings = async (
  userId?: number | null
): Promise<EmployeeUpcomingMeeting[]> => {
  const uid = resolveUserId(userId);
  if (uid == null) return [];

  const tasks = await getEmployeeMyTasks(uid);
  const projectNames = new Map<number, string>();
  for (const task of tasks) {
    const pid = Number(task.project);
    if (!Number.isFinite(pid) || pid <= 0) continue;
    if (!projectNames.has(pid)) {
      projectNames.set(pid, task.projectName?.trim() || `Project ${pid}`);
    }
  }

  const projectIds = [...projectNames.keys()].slice(0, 25);
  const byId = new Map<string, EmployeeUpcomingMeeting>();

  if (projectIds.length > 0) {
    const settled = await Promise.allSettled(
      projectIds.map(async (projectId) => {
        const { data } = await apiClient.get<EmployeeDashboardListResponse<unknown>>(
          "/getTaskMeetings",
          { params: { projectId } }
        );
        if (!data?.success) return [] as EmployeeUpcomingMeeting[];
        const rows = Array.isArray(data.data)
          ? data.data
          : data.data != null && typeof data.data === "object"
            ? [data.data]
            : [];
        const projectName = projectNames.get(projectId) || `Project ${projectId}`;
        return rows
          .map((row) =>
            mapUpcomingMeetingRow(row as Record<string, unknown>, projectName, uid)
          )
          .filter((m): m is EmployeeUpcomingMeeting => m != null);
      })
    );

    for (const result of settled) {
      if (result.status !== "fulfilled") continue;
      for (const meeting of result.value) {
        byId.set(meeting.id, meeting);
      }
    }
  }

  return [...byId.values()]
    .sort((a, b) => meetingSortKey(a) - meetingSortKey(b))
    .slice(0, 20);
};