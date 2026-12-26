import { API_CONFIG, buildApiUrl } from "./api-config";
import type { FilledField } from "@/lib/customFields";
import { ApiError, apiService } from "./api";
import { ProjectTask } from "@/renderer/features/project-management/pages/ProjectDetails/types";
import type { AdminTaskStatus } from "@/types/adminTask";

export interface CreateProjectTaskRequest {
  title: string;
  description: string;
  /** The first of `selectedAssigneeIds`, which reports read; 0 for nobody. */
  assigneeId: number;
  status: string;
  priority: string;
  /** yyyy-MM-dd */
  startDate?: string;
  dueDate?: string;
  estimatedHours: number;
  projectId: number;
  selectedAssigneeIds: number[];
  subtasks: Array<{ id: string; title: string; completed: boolean }>;
  customFields: FilledField[];
  tags: string[];
}

export interface TaskApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T;
  errors: unknown;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

export interface PatchTaskStatusRequest {
  status: string;
  actorUserId: number;
}

/** Fields left out keep their stored value. */
export type UpdateProjectTaskRequest = Partial<CreateProjectTaskRequest> & { actorUserId: number };

export interface ProjectKanbanColumn {
  projectId: number;
  columnId: string;
  order: number;
  title: string;
}

export interface CreateProjectKanbanColumnRequest {
  projectId: number;
  columns: Array<{
    columnId: string;
    order: number;
    title: string;
  }>;
  columnId: string;
  order: number;
  title: string;
}

export interface PutProjectKanbanColumnsOrderRequest {
  projectId: number;
  columns: Array<{
    columnId: string;
    order: number;
    title: string;
  }>;
}

function mapApiStatusToKanban(status: string): ProjectTask["status"] {
  const normalized = String(status || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-");
  if (
    normalized === "to-do" ||
    normalized === "todo" ||
    normalized === "pending" ||
    normalized === "planned"
  ) {
    return "to-do";
  }
  if (normalized === "in-progress" || normalized === "inprogress") {
    return "in-progress";
  }
  if (
    normalized === "on-review" ||
    normalized === "onreview" ||
    normalized === "review"
  ) {
    return "on-review";
  }
  if (
    normalized === "re-work" ||
    normalized === "rework" ||
    normalized === "re_work"
  ) {
    return "re-work";
  }
  if (normalized === "completed" || normalized === "done") return "completed";
  if (normalized === "overdue") return "overdue";
  return "to-do";
}

function mapApiPriority(priority: string): ProjectTask["priority"] {
  const normalized = String(priority || "").toLowerCase();
  if (normalized === "low") return "low";
  if (normalized === "high") return "high";
  if (normalized === "urgent") return "urgent";
  return "medium";
}

export function mapKanbanStatusToApi(status: ProjectTask["status"]): string {
  const map: Record<ProjectTask["status"], string> = {
    planned: "to-do",
    "to-do": "to-do",
    "in-progress": "in-progress",
    "on-review": "on-review",
    "re-work": "re-work",
    completed: "completed",
    overdue: "to-do",
  };
  return map[status] ?? "to-do";
}

/** Values accepted by `/patchTaskStatus` for admin task details (aligned with task-details-service mapping). */
export function mapAdminTaskStatusToPatchApi(status: AdminTaskStatus): string {
  switch (status) {
    case "pending":
      return "to-do";
    case "in-progress":
      return "in-progress";
    case "on-review":
      return "on-review";
    case "re-work":
      return "re-work";
    case "completed":
      return "completed";
    case "cancelled":
      return "cancelled";
    case "on-hold":
      return "on-hold";
    default:
      return "to-do";
  }
}

/** Value for `patchTaskStatus` / `taskId` header: prefer API `TaskID`, else fall back to `id`. */
export function getPatchTaskStatusHeaderId(task: {
  id: string;
  patchTaskId?: string;
}): string {
  return task.patchTaskId ?? task.id;
}

/** Normalize task-list API `data` (array, single object, or wrapped `{ tasks|items|data }`). */
export function normalizeTaskListPayload(data: unknown): any[] {
  if (data == null) return [];
  if (Array.isArray(data)) return data;
  if (typeof data === "object") {
    const row = data as Record<string, unknown>;
    if (Array.isArray(row.tasks)) return row.tasks;
    if (Array.isArray(row.items)) return row.items;
    if (Array.isArray(row.data)) return row.data;
    if (
      row.TaskID != null ||
      row.taskId != null ||
      row.TaskAID != null ||
      row.Title != null ||
      row.title != null
    ) {
      return [data];
    }
  }
  return [];
}

export function mapApiTaskToProjectTask(task: any): ProjectTask {
  const taskAIDRaw =
    task.TaskAID ?? task.taskAId ?? task.taskAID ?? null;
  const taskIDRaw = task.TaskID ?? task.taskID ?? null;

  const n = (v: unknown): number | null => {
    const x = Number(v);
    return Number.isFinite(x) && x > 0 ? x : null;
  };
  const numAID = n(taskAIDRaw);
  const numTID = n(taskIDRaw);

  const uiId =
    numAID != null
      ? String(numAID)
      : numTID != null
        ? String(numTID)
        : task.id != null && String(task.id).trim() !== ""
          ? String(task.id)
          : String(Date.now());

  const patchTaskId = numTID != null ? String(numTID) : undefined;
  const title = task.Title ?? task.title ?? task.tasktitle ?? "Untitled task";
  const description = task.Description ?? task.description ?? task.taskDescription ?? "";
  const status = task.Status ?? task.status ?? task.taskstatus ?? "to-do";
  const priority = task.Priority ?? task.priority ?? task.taskPriority ?? "medium";
  const startDate =
    task.StartDate ??
    task.startDate ??
    task.CreatedAt ??
    task.createdAt ??
    task.created_at ??
    new Date().toISOString();
  const dueDate = task.DueDate ?? task.dueDate ?? task.due_date ?? startDate;
  const projectId = task.ProjectID ?? task.projectId ?? 0;
  const projectNameRaw =
    task.ProjectName ??
    task.projectName ??
    task.ProjectTitle ??
    task.projectTitle ??
    "";
  const projectName =
    String(projectNameRaw).trim() ||
    (projectId ? `Project ${projectId}` : undefined);
  const parsedEstimatedHours = Number(
    task.EstimatedHours ?? task.estimatedHours ?? task.estimated_hours ?? 0
  );
  const estimatedHours =
    Number.isFinite(parsedEstimatedHours) && parsedEstimatedHours >= 0
      ? parsedEstimatedHours
      : 0;

  let parsedDetails: any = {};
  try {
    if (typeof task.DetailsJson === "string" && task.DetailsJson.trim()) {
      parsedDetails = JSON.parse(task.DetailsJson);
    } else if (typeof task.detailsJson === "string" && task.detailsJson.trim()) {
      parsedDetails = JSON.parse(task.detailsJson);
    }
  } catch {
    parsedDetails = {};
  }

  let assigneeIds: number[] = [];
  let parsedAssignees: Array<{ id: number; name: string }> = [];
  try {
    const raw = task.assigneeIdsJson ?? task.AssigneeIdsJson;
    if (typeof raw === "string" && raw.trim()) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsedAssignees = parsed
          .map((x: any) => {
            const id = Number(x.userId ?? x.id);
            if (!Number.isFinite(id) || id <= 0) return null;
            const name =
              String(
                x.assignedMemberNames ??
                  x.userName ??
                  x.name ??
                  `User ${id}`
              ).trim() || `User ${id}`;
            return { id, name };
          })
          .filter(
            (entry): entry is { id: number; name: string } => entry !== null
          );
        assigneeIds = parsedAssignees.map((entry) => entry.id);
      }
    }
  } catch {
    assigneeIds = [];
    parsedAssignees = [];
  }
  const assigneeId = assigneeIds[0] ?? task.assigneeId ?? task.AssigneeId ?? task.taskAssigneID ?? 0;
  const assigneeName =
    task.assigneeName ??
    task.AssigneeName ??
    task.assignedMemberNames ??
    task.AssignedMemberNames ??
    "Unassigned";
  const tags = Array.isArray(parsedDetails.tags)
    ? parsedDetails.tags.map((t: unknown) => String(t))
    : Array.isArray(task.tags)
    ? task.tags
    : [];
  const parsedSubtasks: ProjectTask[] = Array.isArray(parsedDetails.subtasks)
    ? parsedDetails.subtasks
        .map((subtask: any) => {
          const subtaskTitle = String(subtask?.title ?? "").trim();
          if (!subtaskTitle) return null;
          const isCompleted = Boolean(subtask?.completed);
          const subtaskId =
            subtask?.id != null && String(subtask.id).trim() !== ""
              ? String(subtask.id)
              : `subtask-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

          return {
            id: subtaskId,
            title: subtaskTitle,
            description: "",
            status: isCompleted ? "completed" : "to-do",
            priority: "low" as const,
            assignee: [],
            dueDate: {
              start: new Date(startDate),
              end: new Date(dueDate),
            },
            progress: isCompleted ? 100 : 0,
          } satisfies ProjectTask;
        })
        .filter((subtask): subtask is ProjectTask => subtask !== null)
    : [];
  const progress =
    typeof task.progress === "number"
      ? task.progress
      : mapApiStatusToKanban(status) === "completed"
      ? 100
      : mapApiStatusToKanban(status) === "in-progress"
      ? 50
      : 0;

  const mappedAssignees =
    parsedAssignees.length > 0
      ? parsedAssignees.map((assignee) => ({
          id: String(assignee.id),
          name: assignee.name,
          role: "Member",
          status: "online" as const,
        }))
      : Number(assigneeId) > 0 && String(assigneeName).trim().toLowerCase() !== "unassigned"
        ? {
            id: String(assigneeId),
            name: String(assigneeName),
            role: "Member",
            status: "online" as const,
          }
        : [];

  return {
    id: uiId,
    ...(patchTaskId != null ? { patchTaskId } : {}),
    title: String(title),
    description: String(description),
    status: mapApiStatusToKanban(status),
    rawStatus: String(status),
    hasDueDate: Boolean(task.DueDate ?? task.dueDate ?? task.due_date),
    priority: mapApiPriority(priority),
    assignee: mappedAssignees,
    dueDate: {
      start: new Date(startDate),
      end: new Date(dueDate),
    },
    progress,
    estimatedHours,
    labels: tags,
    subtasks: parsedSubtasks,
    projectId: String(projectId),
    ...(projectName ? { projectName } : {}),
  };
}

class ProjectTaskApiService {
  private getToken(): string | null {
    return apiService.getToken();
  }

  private async fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = buildApiUrl(endpoint);
    const defaultHeaders: HeadersInit = { ...API_CONFIG.DEFAULT_HEADERS };
    const token = this.getToken();
    if (token) defaultHeaders["Authorization"] = `Bearer ${token}`;

    const config: RequestInit = {
      ...options,
      headers: {
        ...defaultHeaders,
        ...options.headers,
      },
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();
      if (!response.ok) {
        throw new ApiError(
          data.message || `HTTP error! status: ${response.status}`,
          data.statusCode || response.status
        );
      }
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof Error) throw new ApiError(error.message);
      throw new ApiError("An unexpected error occurred");
    }
  }

  async getTasksByProject(
    projectId: string | number,
    options?: { tag?: string | null }
  ): Promise<ProjectTask[]> {
    const response = await this.fetchApi<TaskApiResponse<unknown>>(
      API_CONFIG.PROJECT_TASKS.BY_PROJECT(projectId, options?.tag),
      { method: "GET" }
    );

    if (!response.success) return [];
    return normalizeTaskListPayload(response.data).map(mapApiTaskToProjectTask);
  }

  async getAssignedTasksByUser(userId: string | number): Promise<ProjectTask[]> {
    const response = await this.fetchApi<TaskApiResponse<unknown>>(
      API_CONFIG.PROJECT_TASKS.ASSIGNED_TASKS_BY_USER(userId),
      { method: "GET" }
    );

    if (!response.success) return [];
    return normalizeTaskListPayload(response.data).map(mapApiTaskToProjectTask);
  }

  async getInProgressTasksByProject(projectId: string | number): Promise<ProjectTask[]> {
    const response = await this.fetchApi<TaskApiResponse<unknown>>(
      API_CONFIG.PROJECT_TASKS.IN_PROGRESS_BY_PROJECT(projectId),
      { method: "GET" }
    );

    if (!response.success) return [];
    return normalizeTaskListPayload(response.data).map(mapApiTaskToProjectTask);
  }

  /** Returns the business id of the new task. */
  async createTask(payload: CreateProjectTaskRequest): Promise<number> {
    const response = await this.fetchApi<TaskApiResponse<any>>(
      API_CONFIG.PROJECT_TASKS.CREATE,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );

    const row = Array.isArray(response.data) ? response.data[0] : response.data;
    const taskId = Number(row?.taskId ?? row?.TaskID);
    if (!response.success || !(taskId > 0)) {
      throw new ApiError(response.message || "Failed to create task");
    }
    return taskId;
  }

  /** @param taskIdHeader API `TaskID` when available (see `getPatchTaskStatusHeaderId`). */
  async patchTaskStatus(taskIdHeader: string | number, payload: PatchTaskStatusRequest): Promise<void> {
    const response = await this.fetchApi<TaskApiResponse<unknown>>(
      API_CONFIG.PROJECT_TASKS.PATCH_STATUS,
      {
        method: "PATCH",
        headers: {
          taskId: String(taskIdHeader),
        },
        body: JSON.stringify(payload),
      }
    );

    if (!response.success) {
      throw new ApiError(response.message || "Failed to update task status");
    }
  }

  async updateTask(taskId: string | number, payload: UpdateProjectTaskRequest): Promise<void> {
    const response = await this.fetchApi<TaskApiResponse<any>>(
      API_CONFIG.PROJECT_TASKS.PUT_TASK,
      {
        method: "PUT",
        headers: {
          taskId: String(taskId),
        },
        body: JSON.stringify(payload),
      }
    );

    if (!response.success) {
      throw new ApiError(response.message || "Failed to update task");
    }
  }

  /** @param taskIdHeader API `TaskID` when available (see `getPatchTaskStatusHeaderId`). */
  async deleteTask(taskIdHeader: string | number): Promise<void> {
    const response = await this.fetchApi<TaskApiResponse<unknown>>(
      API_CONFIG.PROJECT_TASKS.DELETE_TASK,
      {
        method: "DELETE",
        headers: {
          taskId: String(taskIdHeader),
        },
      }
    );

    if (!response.success) {
      throw new ApiError(response.message || "Failed to delete task");
    }
  }

  async getProjectKanbanColumns(projectId: string | number): Promise<ProjectKanbanColumn[]> {
    const response = await this.fetchApi<TaskApiResponse<any>>(
      API_CONFIG.PROJECT_TASKS.KANBAN_COLUMNS(projectId),
      { method: "GET" }
    );

    if (!response.success || !response.data) return [];

    let rawColumns: any[] = [];
    if (Array.isArray(response.data)) {
      rawColumns = response.data;
    } else if (typeof response.data.kanbanColumnsJson === "string") {
      try {
        const parsed = JSON.parse(response.data.kanbanColumnsJson);
        rawColumns = Array.isArray(parsed) ? parsed : [];
      } catch {
        rawColumns = [];
      }
    } else if (Array.isArray(response.data.columns)) {
      rawColumns = response.data.columns;
    }

    return rawColumns
      .map((item) => ({
        projectId: Number(
          item.projectId ??
            item.ProjectId ??
            item.projectID ??
            response.data.projectId ??
            projectId
        ),
        columnId: String(item.columnId ?? item.ColumnId ?? item.columnID ?? ""),
        order: Number(item.order ?? item.Order ?? 0),
        title: String(item.title ?? item.Title ?? ""),
      }))
      .filter((column) => column.columnId.trim() && column.title.trim())
      .sort((a, b) => a.order - b.order);
  }

  async postProjectKanbanColumn(payload: CreateProjectKanbanColumnRequest): Promise<void> {
    const response = await this.fetchApi<TaskApiResponse<unknown>>(
      API_CONFIG.PROJECT_TASKS.POST_KANBAN_COLUMN,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );

    if (!response.success) {
      throw new ApiError(response.message || "Failed to create kanban column");
    }
  }

  async putProjectKanbanColumnsOrder(payload: PutProjectKanbanColumnsOrderRequest): Promise<void> {
    const response = await this.fetchApi<TaskApiResponse<unknown>>(
      API_CONFIG.PROJECT_TASKS.PUT_KANBAN_COLUMNS_ORDER,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );

    if (!response.success) {
      throw new ApiError(response.message || "Failed to update kanban column order");
    }
  }

  async deleteProjectKanbanColumn(projectId: number, columnId: string): Promise<void> {
    const response = await this.fetchApi<TaskApiResponse<unknown>>(
      API_CONFIG.PROJECT_TASKS.DELETE_KANBAN_COLUMN(projectId, columnId),
      { method: "DELETE" }
    );

    if (!response.success) {
      throw new ApiError(response.message || "Failed to delete kanban column");
    }
  }
}

export const projectTaskApi = new ProjectTaskApiService();

