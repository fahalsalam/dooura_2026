import { API_CONFIG, buildApiUrl } from "@/services/api-config";
import { apiService } from "@/services/api";

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

/** Normalized running-timer row from `/getRunningTask`. */
export interface RunningTaskItem {
  id: string;
  patchTaskId?: string;
  title: string;
  projectId?: string;
  projectName?: string;
  status: string;
  priority?: string;
  /** True when the API marks the timer as actively running. */
  running: boolean;
  /**
   * Open-segment elapsed ms when the API provides a duration snapshot.
   * `null` when the payload has no elapsed field (do not treat as 0).
   */
  elapsedMs: number | null;
  /**
   * Completed legs in the current block (since last stop), when API provides it.
   * `null` when absent.
   */
  accumulatedMs: number | null;
  startedAt?: string | null;
  description?: string;
  notes?: string;
  estimatedHours?: number;
  dueDate?: string | null;
  startDate?: string | null;
  action?: string;
  timerEntryId?: string;
}

function pickStr(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const v = row[key];
    if (v == null) continue;
    const s = String(v).trim();
    if (s) return s;
  }
  return "";
}

function pickNum(row: Record<string, unknown>, ...keys: string[]): number | null {
  for (const key of keys) {
    const v = row[key];
    if (v == null || v === "") continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function isRunningTaskPayload(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return (
    row.taskId != null ||
    row.TaskID != null ||
    row.TaskId != null ||
    row.timerEntryId != null ||
    row.TimerEntryId != null ||
    typeof row.title === "string" ||
    typeof row.Title === "string"
  );
}

async function getJson<T>(endpoint: string): Promise<T | null> {
  const token = apiService.getToken();
  const res = await fetch(buildApiUrl(endpoint), {
    method: "GET",
    headers: {
      ...API_CONFIG.DEFAULT_HEADERS,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const json = (await res.json()) as Envelope<T>;
  if (!res.ok || json.success === false) {
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return (json.data ?? null) as T | null;
}

/** Parse count from flexible API payloads. */
export function parseRunningTaskCount(data: unknown): number {
  if (data == null) return 0;
  if (typeof data === "number" && Number.isFinite(data)) {
    return Math.max(0, Math.floor(data));
  }
  if (typeof data === "string" && data.trim() !== "" && Number.isFinite(Number(data))) {
    return Math.max(0, Math.floor(Number(data)));
  }
  if (Array.isArray(data)) return data.length;
  if (isRunningTaskPayload(data)) return 1;
  if (data && typeof data === "object") {
    const row = data as Record<string, unknown>;
    const n = pickNum(
      row,
      "count",
      "Count",
      "runningTaskCount",
      "RunningTaskCount",
      "total",
      "Total",
      "value",
      "Value"
    );
    if (n != null) return Math.max(0, Math.floor(n));
  }
  return 0;
}

/** Normalize API `data` into a list (API may return one object or an array). */
export function normalizeRunningTaskPayload(data: unknown): unknown[] {
  if (data == null) return [];
  if (Array.isArray(data)) return data;
  if (typeof data === "object") {
    const row = data as Record<string, unknown>;
    if (Array.isArray(row.items)) return row.items;
    if (Array.isArray(row.tasks)) return row.tasks;
    if (Array.isArray(row.runningTasks)) return row.runningTasks;
    if (Array.isArray(row.RunningTasks)) return row.RunningTasks;
    if (Array.isArray(row.data)) return row.data;
    if (isRunningTaskPayload(data)) return [data];
  }
  return [];
}

/** Minimal local timer shape used to fill gaps when `/getRunningTask` is incomplete. */
export interface LocalRunningTimerInput {
  taskId: string;
  patchTaskId?: string;
  title: string;
  projectId?: string;
  projectName?: string;
  status?: string;
  priority?: string;
  description?: string;
  notes?: string;
  estimatedHours?: number;
  dueDate?: string | null;
  running: boolean;
  startedAtMs: number | null;
  accumulatedMs: number;
}

function timerKeys(taskId: string, patchTaskId?: string | null): string[] {
  const keys = [String(taskId)];
  if (patchTaskId != null && String(patchTaskId).trim() !== "") {
    keys.push(String(patchTaskId));
  }
  return keys;
}

function runningItemKeys(item: RunningTaskItem): string[] {
  return timerKeys(item.id, item.patchTaskId);
}

function localTimerToRunningItem(timer: LocalRunningTimerInput): RunningTaskItem {
  const liveMs =
    timer.running && timer.startedAtMs != null
      ? Math.max(0, Date.now() - timer.startedAtMs)
      : null;
  return {
    id: timer.taskId,
    patchTaskId: timer.patchTaskId,
    title: timer.title || "Untitled task",
    projectId: timer.projectId,
    projectName: timer.projectName,
    status: timer.status || "in-progress",
    priority: timer.priority,
    running: timer.running,
    elapsedMs: liveMs,
    accumulatedMs: Math.max(0, timer.accumulatedMs),
    startedAt:
      timer.startedAtMs != null
        ? new Date(timer.startedAtMs).toISOString()
        : null,
    description: timer.description,
    notes: timer.notes,
    estimatedHours: timer.estimatedHours,
    dueDate: timer.dueDate ?? null,
  };
}

/**
 * Union `/getRunningTask` rows with in-session TimerContext timers.
 * Backend often returns a single "current" object even when multiple timers
 * are live locally — the Working menu uses TimerContext, so this keeps the
 * Running Tasks page / sidebar badge aligned with that list.
 */
export function mergeRunningTasksWithLocal(
  apiTasks: RunningTaskItem[],
  localTimers: LocalRunningTimerInput[],
  projectId?: number | null
): RunningTaskItem[] {
  const projectFilter =
    projectId != null && Number.isFinite(projectId) && projectId > 0
      ? String(projectId)
      : null;

  const locals = localTimers.filter((t) => {
    if (!projectFilter) return true;
    return t.projectId != null && String(t.projectId) === projectFilter;
  });

  const result: RunningTaskItem[] = [];
  const seen = new Set<string>();

  const markSeen = (item: RunningTaskItem) => {
    for (const key of runningItemKeys(item)) seen.add(key);
  };

  const isSeen = (taskId: string, patchTaskId?: string | null) =>
    timerKeys(taskId, patchTaskId).some((key) => seen.has(key));

  for (const api of apiTasks) {
    if (projectFilter && api.projectId && String(api.projectId) !== projectFilter) {
      continue;
    }
    if (isSeen(api.id, api.patchTaskId)) continue;

    const local = locals.find((t) =>
      timerKeys(t.taskId, t.patchTaskId).some((key) =>
        runningItemKeys(api).includes(key)
      )
    );

    if (local) {
      result.push({
        ...api,
        // Local session is authoritative for live/paused while the tab is open.
        running: local.running,
        title: api.title || local.title,
        projectName: api.projectName || local.projectName,
        projectId: api.projectId || local.projectId,
        accumulatedMs:
          api.accumulatedMs != null
            ? Math.max(api.accumulatedMs, local.accumulatedMs)
            : local.accumulatedMs,
        elapsedMs:
          local.running && local.startedAtMs != null
            ? Math.max(0, Date.now() - local.startedAtMs)
            : api.elapsedMs,
      });
    } else {
      result.push(api);
    }
    markSeen(result[result.length - 1]!);
  }

  for (const local of locals) {
    if (isSeen(local.taskId, local.patchTaskId)) continue;
    const item = localTimerToRunningItem(local);
    result.push(item);
    markSeen(item);
  }

  return result;
}

function mapRunningTaskRow(raw: unknown, index: number): RunningTaskItem | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;

  const taskId = pickStr(row, "taskId", "TaskID", "TaskId", "patchTaskId");
  const uiId =
    pickStr(row, "TaskAID", "taskAId", "TaskAId", "id", "Id") ||
    taskId ||
    `running-${index}`;
  const title =
    pickStr(row, "title", "Title", "taskTitle", "TaskTitle", "name", "Name") ||
    "Untitled task";
  const projectId =
    pickStr(row, "projectId", "ProjectID", "ProjectId") || undefined;
  const projectName =
    pickStr(row, "projectName", "ProjectName", "projectTitle", "ProjectTitle") ||
    (projectId ? `Project ${projectId}` : undefined);
  const status =
    pickStr(row, "taskStatus", "TaskStatus", "status", "Status") || "in-progress";
  const priority = pickStr(row, "priority", "Priority") || undefined;
  const description = pickStr(row, "description", "Description") || undefined;
  const notes = pickStr(row, "notes", "Notes") || undefined;
  const estimatedHours = pickNum(row, "estimatedHours", "EstimatedHours") ?? undefined;
  const dueDate =
    pickStr(row, "dueDate", "DueDate", "due_date") || null;
  const startDate =
    pickStr(row, "startDate", "StartDate", "start_date") || null;
  const action = pickStr(row, "action", "Action") || undefined;
  const timerEntryId =
    pickStr(row, "timerEntryId", "TimerEntryId") || undefined;

  const actionLower = (action ?? "").toLowerCase();
  const runningFlag = row.isRunning ?? row.IsRunning ?? row.running ?? row.Running;
  let running: boolean;
  if (typeof runningFlag === "boolean") {
    running = runningFlag;
  } else if (actionLower) {
    // Timer log actions: start = running; pause/stop/end = not running
    running = actionLower === "start" || actionLower === "resume";
  } else {
    running = String(status).toLowerCase() !== "paused";
  }

  const startedAt =
    pickStr(
      row,
      "startTime",
      "StartTime",
      "startedAt",
      "StartedAt",
      "occurredAt",
      "OccurredAt",
      "timerStartedAt"
    ) || null;

  const elapsedSeconds = pickNum(
    row,
    "elapsedSeconds",
    "ElapsedSeconds",
    "elapsedSec",
    "durationSeconds",
    "DurationSeconds",
    "totalSeconds",
    "TotalSeconds"
  );
  // Only use explicit *session* elapsed fields. Do NOT derive from `startedAt`
  // (timezone-skewed strings → ~5.5h IST jumps) or totalWorkingTime (lifetime total).
  const elapsedMsRaw = pickNum(
    row,
    "elapsedMs",
    "ElapsedMs",
    "elapsedMilliseconds",
    "ElapsedMilliseconds"
  );

  let elapsedMs: number | null = null;
  if (elapsedMsRaw != null) {
    elapsedMs = Math.max(
      0,
      elapsedMsRaw > 0 && elapsedMsRaw < 1_000_000
        ? elapsedMsRaw * 1000
        : elapsedMsRaw
    );
  } else if (elapsedSeconds != null) {
    elapsedMs = Math.max(0, elapsedSeconds * 1000);
  }

  const accumulatedSeconds = pickNum(
    row,
    "accumulatedSeconds",
    "AccumulatedSeconds",
    "currentBlockSeconds",
    "CurrentBlockSeconds"
  );
  const accumulatedMsRaw = pickNum(
    row,
    "accumulatedMs",
    "AccumulatedMs",
    "accumulatedMilliseconds"
  );
  let accumulatedMs: number | null = null;
  if (accumulatedMsRaw != null) {
    accumulatedMs = Math.max(
      0,
      accumulatedMsRaw > 0 && accumulatedMsRaw < 1_000_000
        ? accumulatedMsRaw * 1000
        : accumulatedMsRaw
    );
  } else if (accumulatedSeconds != null) {
    accumulatedMs = Math.max(0, accumulatedSeconds * 1000);
  }

  return {
    id: uiId,
    patchTaskId: taskId || undefined,
    title,
    projectId,
    projectName,
    status,
    priority: priority || undefined,
    running,
    elapsedMs,
    accumulatedMs,
    startedAt,
    description,
    notes,
    estimatedHours: estimatedHours ?? undefined,
    dueDate,
    startDate,
    action,
    timerEntryId,
  };
}

/**
 * Actively tracking timer count from `/getRunningTaskCount`, with fallback to
 * counting `/getRunningTask` rows when the count endpoint is empty or fails.
 */
export async function fetchRunningTaskCount(
  projectId?: number | null
): Promise<number> {
  try {
    const data = await getJson<unknown>(
      API_CONFIG.PROJECT_TASKS.RUNNING_TASK_COUNT(projectId)
    );
    const count = parseRunningTaskCount(data);
    if (count > 0) return count;
  } catch {
    // Fall through to list-based count.
  }
  const tasks = await fetchRunningTasks(projectId);
  return tasks.filter((t) => t.running).length;
}

/**
 * Running Tasks page — list of currently running (and related) timer tasks.
 * `/getRunningTask` may return a **single object** or an array in `data`.
 */
export async function fetchRunningTasks(
  projectId?: number | null
): Promise<RunningTaskItem[]> {
  const data = await getJson<unknown>(
    API_CONFIG.PROJECT_TASKS.RUNNING_TASK(projectId)
  );
  return normalizeRunningTaskPayload(data)
    .map((row, i) => mapRunningTaskRow(row, i))
    .filter((row): row is RunningTaskItem => row != null);
}
