import { parseFields, type FilledField } from "@/lib/customFields";
import { API_CONFIG, buildApiUrl } from "./api-config";
import { ApiError, apiService } from "./api";
import { AdminTask, AdminTaskPriority, AdminTaskStatus } from "@/types/adminTask";
import { describeHistory, parseHistoryTime } from "@/lib/taskHistory";

export interface TaskHistoryEvent {
  id: string;
  action: string;
  description: string;
  user: string;
  timestamp: Date;
  metadata: Record<string, unknown>;
}

export interface TaskCommentItem {
  id: string;
  author: string;
  authorAvatar?: string;
  contentHtml: string;
  contentText: string;
  timestamp: Date;
  isAdmin: boolean;
  attachments: Array<{
    id: string;
    fileName: string;
    fileType: string;
    fileUrl: string;
    fileSizeBytes: number;
  }>;
}

export interface TaskMeetingItem {
  id: string;
  taskId: number;
  projectId: number;
  title: string;
  meetingDate: string;
  meetingTime: string;
  meetingUrl: string;
  notes: string;
  participants: Array<{ userId: number; name: string }>;
  createdAt: Date;
  updatedAt: Date | null;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors: unknown;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

interface ApiTaskDetailsPayload {
  task: any;
  history: any[];
  comments: any[];
}

export interface PostTaskCommentPayload {
  taskId: number;
  projectId: number;
  contentHtml: string;
  contentText: string;
  mentions: Array<{ userId: number; name: string }>;
  attachments: Array<{
    fileName: string;
    fileType: string;
    fileUrl: string;
    fileSizeBytes: number;
  }>;
}

export interface PostTaskMeetingPayload {
  taskId: number;
  projectId: number;
  title: string;
  meetingDate: string;
  meetingTime: string;
  meetingUrl: string;
  notes: string;
  participants: Array<{ userId: number; name: string }>;
}

export interface PostTaskTimerActionPayload {
  taskId: number;
  projectId: number;
  action: string;
  note: string;
  occurredAt: string;
  startTime: string | null;
  endTime: string | null;
  /** Optional — scope this timer entry to a subtask (per-subtask time tracking). */
  subtaskId?: string | null;
}

export interface TaskTimerLogItem {
  action: string;
  note: string;
  occurredAt: Date;
  startTime: Date | null;
  endTime: Date | null;
  recordedAt: Date;
  actorUserId: number;
  userName: string;
  /** GUID id of the subtask this entry belongs to, or null for task-level timers. */
  subtaskId: string | null;
}

export function sortTimerLogsChronologically(logs: TaskTimerLogItem[]): TaskTimerLogItem[] {
  return [...logs].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
}

/** Normalize timer-log API `data` (array, single object, or wrapped). */
export function normalizeTimerLogPayload(data: unknown): unknown[] {
  if (data == null) return [];
  if (Array.isArray(data)) return data;
  if (typeof data === "object") {
    const row = data as Record<string, unknown>;
    if (Array.isArray(row.items)) return row.items;
    if (Array.isArray(row.logs)) return row.logs;
    if (Array.isArray(row.data)) return row.data;
    if (
      row.Action != null ||
      row.action != null ||
      row.OccurredAt != null ||
      row.occurredAt != null
    ) {
      return [data];
    }
  }
  return [];
}

/**
 * Parse API datetimes. Naive ISO strings without timezone
 * (`2026-10-03T08:36:00`) are treated as **UTC** (append `Z`). Browsers otherwise
 * parse them as local time, which in IST (+05:30) inflates live timers by ~5.5h
 * on refresh / re-enter.
 */
export function parseApiDate(value: unknown): Date | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    // Heuristic: seconds vs milliseconds since epoch
    const ms = value < 1e12 ? value * 1000 : value;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === "string") {
    const s = value.trim();
    if (!s) return null;
    // Already has offset / Z
    if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) {
      const d = new Date(s);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    // Naive ISO datetime → UTC
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(s)) {
      const d = new Date(`${s}Z`);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    // Date-only
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      const d = new Date(`${s}T00:00:00Z`);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value as string | number);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Logs on or after the last `stop` (exclusive of that stop) — one client "session" block. */
function sliceTimerLogsSinceLastStop(asc: TaskTimerLogItem[]): TaskTimerLogItem[] {
  let lastStopIdx = -1;
  for (let i = asc.length - 1; i >= 0; i--) {
    if (asc[i].action.toLowerCase() === "stop") {
      lastStopIdx = i;
      break;
    }
  }
  return lastStopIdx === -1 ? asc : asc.slice(lastStopIdx + 1);
}

function lastStartInWindow(window: TaskTimerLogItem[]): TaskTimerLogItem | null {
  for (let i = window.length - 1; i >= 0; i--) {
    if (window[i].action.toLowerCase() === "start") return window[i];
  }
  return null;
}

/**
 * Sum completed pause/stop legs from a chronological window.
 * Clamps each leg to the open `start` → pause/stop span so a bad backend
 * `startTime` (often the *first* session start reused on later pauses) cannot
 * inflate totals on pause/resume cycles.
 */
function sumCompletedLegsClamped(window: TaskTimerLogItem[]): number {
  let sum = 0;
  let openStartMs: number | null = null;

  for (const log of window) {
    const act = log.action.toLowerCase();
    if (act === "start") {
      openStartMs = log.occurredAt.getTime();
      continue;
    }
    if ((act === "pause" || act === "stop") && openStartMs != null) {
      const endMs = (log.endTime ?? log.occurredAt).getTime();
      const claimedStart = log.startTime?.getTime() ?? openStartMs;
      const segStart = Math.max(openStartMs, claimedStart);
      const segEnd = Math.max(segStart, endMs);
      const raw = Math.max(0, segEnd - segStart);
      // Hard cap: never longer than occurredAt(start) → occurredAt(pause/stop)
      const byOccurred = Math.max(0, log.occurredAt.getTime() - openStartMs);
      sum += byOccurred > 0 ? Math.min(raw, byOccurred) : raw;
      openStartMs = null;
    }
  }
  return sum;
}

/** Completed pause/stop legs only within the current block (since last `stop` on the server). */
export function accumulatedMsInCurrentTimerBlock(logs: TaskTimerLogItem[]): number {
  const asc = sortTimerLogsChronologically(logs);
  return sumCompletedLegsClamped(sliceTimerLogsSinceLastStop(asc));
}

/** All completed pause/stop legs across the full log (for Total spent). */
export function totalCompletedTimerMsFromLogs(logs: TaskTimerLogItem[]): number {
  return sumCompletedLegsClamped(sortTimerLogsChronologically(logs));
}

/** Start anchor for the active running segment (latest `start` in the post-stop window). */
export function sessionStartAnchorMsFromLogs(logs: TaskTimerLogItem[]): number | null {
  const asc = sortTimerLogsChronologically(logs);
  const window = sliceTimerLogsSinceLastStop(asc);
  const row = lastStartInWindow(window);
  if (!row) return null;
  // Prefer startTime when present (segment open time); fall back to occurredAt.
  // Both are parsed via parseApiDate (naive ISO → UTC).
  if (row.startTime) return row.startTime.getTime();
  return row.occurredAt.getTime();
}

/**
 * Only correct clearly impossible server anchors (future / epoch-corrupt).
 * Do NOT re-anchor long continuous sessions to `now` — that resets the live clock
 * every time the user re-opens the task page.
 */
function reanchorIfServerStartImplausibleForRunning(
  _accumulatedMs: number,
  startedAtMs: number | null,
  nowMs: number
): number | null {
  if (startedAtMs == null) return null;
  const liveMs = nowMs - startedAtMs;
  // Future timestamps are clearly wrong
  if (liveMs < 0) return nowMs;
  // Epoch / corrupt defaults (e.g. 1970) with an absurd live span
  const fourteenDays = 14 * 24 * 60 * 60 * 1000;
  if (startedAtMs < 1_000_000_000_000 && liveMs > fourteenDays) {
    return nowMs;
  }
  return startedAtMs;
}

export type ComputeTimerSyncFromLogsResult =
  | { kind: "remove" }
  | { kind: "sync"; running: boolean; accumulatedMs: number; startedAtMs: number | null };

/**
 * Derives timer UI state from server logs. Returns `remove` when there is no active timer.
 * When `running`, if `clientAnchorMsForFreshRun` is set (after a successful client start/resume POST),
 * always use it for `startedAtMs`. Server log `startTime` can be wrong or a different clock; resume
 * with accumulated pause legs must not fall back to a bad server anchor (debug 4794fc: ~5.5h skew).
 * When no client anchor, derive from server logs.
 */
export function computeTimerSyncFromLogs(
  logs: TaskTimerLogItem[],
  options?: {
    clientAnchorMsForFreshRun?: number | null;
    /** Prefer this wall-clock start when restoring an active run (e.g. from `/getRunningTask`). */
    runningTaskStartedAtMs?: number | null;
    /** Optional elapsed snapshot from `/getRunningTask` used when log anchors are missing. */
    runningTaskElapsedMs?: number | null;
    /** Earliest plausible session start (task createdAt / updatedAt). */
    notBeforeMs?: number | null;
  }
): ComputeTimerSyncFromLogsResult {
  if (!logs.length) {
    // Logs empty/unavailable — still restore from getRunningTask when present.
    const runningStarted = options?.runningTaskStartedAtMs;
    const runningElapsed = options?.runningTaskElapsedMs;
    if (runningStarted != null && Number.isFinite(runningStarted)) {
      return {
        kind: "sync",
        running: true,
        startedAtMs: runningStarted,
        accumulatedMs: 0,
      };
    }
    if (runningElapsed != null && Number.isFinite(runningElapsed) && runningElapsed > 0) {
      return {
        kind: "sync",
        running: true,
        startedAtMs: Date.now() - Math.max(0, runningElapsed),
        accumulatedMs: 0,
      };
    }
    return { kind: "remove" };
  }

  const asc = sortTimerLogsChronologically(logs);
  const latestLog = asc[asc.length - 1];
  const latestAct = latestLog.action.toLowerCase();

  if (latestAct === "stop") return { kind: "remove" };
  if (latestAct !== "start" && latestAct !== "pause") return { kind: "remove" };

  // Lifetime completed legs (all blocks), not just since last stop — so stop→start
  // continues the clock instead of resetting the UI to 00:00:00.
  const accumulatedMs = totalCompletedTimerMsFromLogs(logs);
  const running = latestAct === "start";

  let startedAtMs: number | null = null;
  if (running) {
    const prefer = options?.clientAnchorMsForFreshRun;
    const fromRunningTask = options?.runningTaskStartedAtMs;
    if (prefer != null) {
      startedAtMs = prefer;
    } else if (
      options?.runningTaskElapsedMs != null &&
      Number.isFinite(options.runningTaskElapsedMs) &&
      options.runningTaskElapsedMs >= 0 &&
      // Prefer elapsed snapshot over raw startedAt — avoids TZ-skewed startedAt strings.
      options.runningTaskElapsedMs < 12 * 60 * 60 * 1000
    ) {
      startedAtMs = Date.now() - Math.max(0, options.runningTaskElapsedMs);
    } else if (fromRunningTask != null && Number.isFinite(fromRunningTask)) {
      startedAtMs = fromRunningTask;
    } else {
      const anchorMs = sessionStartAnchorMsFromLogs(logs);
      const rawStarted = anchorMs != null ? anchorMs : null;
      startedAtMs = reanchorIfServerStartImplausibleForRunning(
        accumulatedMs,
        rawStarted,
        Date.now()
      );
    }

    startedAtMs = sanitizeRunningStartedAtMs({
      startedAtMs,
      accumulatedMs,
      runningTaskElapsedMs: options?.runningTaskElapsedMs,
      notBeforeMs: options?.notBeforeMs ?? null,
    });
  }

  return { kind: "sync", running, accumulatedMs, startedAtMs };
}

/** Minimal timer row from client context (for merge / skip-restore helpers). */
export type LocalTimerSlice = {
  taskId: string;
  running: boolean;
  startedAtMs: number | null;
  accumulatedMs: number;
};

/**
 * Right after POST start + `startTimer`, refetched logs may still omit the new "start" row.
 * Applying that stale snapshot would remove the timer or re-apply an old pause — or inflate
 * `accumulatedMs`. Skip one restore cycle while the client anchor is fresh.
 */
export function shouldSkipTimerRestoreForStaleLogsAfterLocalStart(
  clientAnchorMs: number | null | undefined,
  existing: LocalTimerSlice | undefined,
  raw: ComputeTimerSyncFromLogsResult,
  graceMs = 15_000
): boolean {
  if (!existing?.running || clientAnchorMs == null) return false;
  if (Date.now() - clientAnchorMs > graceMs) return false;

  if (raw.kind === "remove" || (raw.kind === "sync" && !raw.running)) {
    return true;
  }

  if (
    raw.kind === "sync" &&
    raw.running &&
    existing.accumulatedMs === 0 &&
    raw.accumulatedMs > existing.accumulatedMs
  ) {
    return true;
  }

  return false;
}

/**
 * When the user navigates away and back, keep the in-memory session clock.
 * Server log / getRunningTask timestamps are often timezone-skewed (e.g. IST +5:30
 * → live jumps to ~5h30m). Never adopt an older server `startedAtMs` over a local
 * running anchor — that was the page-reenter inflation bug.
 */
export function mergeTimerSyncRespectingLocalSession(
  taskId: string,
  result: ComputeTimerSyncFromLogsResult,
  existing: LocalTimerSlice | undefined
): ComputeTimerSyncFromLogsResult {
  if (result.kind === "remove") return result;
  if (!existing || existing.taskId !== taskId) return result;

  // Local already running with a wall-clock anchor → keep it. Only take server
  // accumulated when it is slightly ahead (new pause leg landed) but still keep local start.
  if (result.running && existing.running && existing.startedAtMs != null) {
    const accumDelta = result.accumulatedMs - existing.accumulatedMs;
    const accumulatedMs =
      accumDelta > 0 && accumDelta < 60_000
        ? result.accumulatedMs
        : accumDelta > 60_000 && result.accumulatedMs > existing.accumulatedMs * 1.5 + 60_000
          ? existing.accumulatedMs // reject sudden inflation
          : Math.max(existing.accumulatedMs, result.accumulatedMs);

    return {
      kind: "sync",
      running: true,
      startedAtMs: existing.startedAtMs,
      accumulatedMs,
    };
  }

  // Local paused with accumulated time — don't let a bad running restore wipe it
  // unless the server also says paused with a sane accumulated value.
  if (!existing.running && existing.accumulatedMs > 0 && result.running) {
    // Server says running again (resume from another tab) — allow, but sanitize start.
    return result;
  }

  if (!result.running && !existing.running) {
    // Both paused: take the larger sane accumulated (completed legs).
    if (
      result.accumulatedMs > existing.accumulatedMs * 1.5 + 60_000 &&
      result.accumulatedMs - existing.accumulatedMs > 60_000
    ) {
      return {
        kind: "sync",
        running: false,
        startedAtMs: null,
        accumulatedMs: existing.accumulatedMs,
      };
    }
  }

  return result;
}

/**
 * If a restored running anchor implies an implausible live span (classic +5/+5.5h
 * timezone skew, or older than the task itself), re-anchor using elapsed snapshot
 * or "now".
 */
export function sanitizeRunningStartedAtMs(options: {
  startedAtMs: number | null;
  accumulatedMs: number;
  nowMs?: number;
  /** Elapsed ms from `/getRunningTask` when trustworthy. */
  runningTaskElapsedMs?: number | null;
  /** Task createdAt / updatedAt lower bound for live span. */
  notBeforeMs?: number | null;
}): number | null {
  const nowMs = options.nowMs ?? Date.now();
  let startedAtMs = options.startedAtMs;
  if (startedAtMs == null) {
    if (
      options.runningTaskElapsedMs != null &&
      Number.isFinite(options.runningTaskElapsedMs) &&
      options.runningTaskElapsedMs >= 0
    ) {
      return nowMs - options.runningTaskElapsedMs;
    }
    return null;
  }

  let liveMs = nowMs - startedAtMs;
  if (liveMs < 0) {
    startedAtMs = nowMs;
    liveMs = 0;
  }

  const TZ_SKEW_MS = 5.5 * 60 * 60 * 1000; // IST
  const nearTzSkew =
    Math.abs(liveMs - TZ_SKEW_MS) < 3 * 60 * 1000 ||
    Math.abs(liveMs - 5 * 60 * 60 * 1000) < 3 * 60 * 1000;

  if (options.notBeforeMs != null && Number.isFinite(options.notBeforeMs)) {
    const maxLive = Math.max(0, nowMs - options.notBeforeMs) + 60_000;
    if (liveMs > maxLive) {
      if (
        options.runningTaskElapsedMs != null &&
        options.runningTaskElapsedMs >= 0 &&
        options.runningTaskElapsedMs <= maxLive
      ) {
        return nowMs - options.runningTaskElapsedMs;
      }
      return Math.max(options.notBeforeMs, nowMs - Math.min(liveMs, maxLive));
    }
  }

  if (nearTzSkew && options.accumulatedMs === 0) {
    if (
      options.runningTaskElapsedMs != null &&
      options.runningTaskElapsedMs >= 0 &&
      options.runningTaskElapsedMs < 12 * 60 * 60 * 1000
    ) {
      return nowMs - options.runningTaskElapsedMs;
    }
    // No elapsed snapshot: keep the parsed start (after UTC-naive fix) rather than
    // hard-resetting to 0 — refresh must preserve continuous session time.
  }

  return startedAtMs;
}

function mapApiStatus(status: string): AdminTaskStatus {
  const normalized = String(status || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-");
  if (normalized === "in-progress" || normalized === "inprogress") return "in-progress";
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
  if (normalized === "cancelled" || normalized === "canceled") return "cancelled";
  if (normalized === "on-hold" || normalized === "onhold") return "on-hold";
  if (
    normalized === "to-do" ||
    normalized === "todo" ||
    normalized === "planned" ||
    normalized === "pending"
  ) {
    return "pending";
  }
  return "pending";
}

function mapApiPriority(priority: string): AdminTaskPriority {
  const normalized = String(priority || "").toLowerCase();
  if (normalized === "low") return "low";
  if (normalized === "high") return "high";
  if (normalized === "urgent") return "urgent";
  return "medium";
}

function parseDetailsJson(detailsJson: unknown): {
  tags: string[];
  uploadedFiles: string[];
  subtasks: unknown[];
  customFields: FilledField[];
} {
  try {
    if (typeof detailsJson !== "string" || !detailsJson.trim()) {
      return { tags: [], uploadedFiles: [], subtasks: [], customFields: [] };
    }
    const parsed = JSON.parse(detailsJson);
    return {
      tags: Array.isArray(parsed.tags) ? parsed.tags.map((t: unknown) => String(t)) : [],
      uploadedFiles: Array.isArray(parsed.uploadedFiles)
        ? parsed.uploadedFiles.map((f: unknown) => String(f))
        : [],
      subtasks: Array.isArray(parsed.subtasks) ? parsed.subtasks : [],
      customFields: parseFields(parsed.customFields),
    };
  } catch {
    return { tags: [], uploadedFiles: [], subtasks: [], customFields: [] };
  }
}

/** Normalized subtask row from DetailsJson.subtasks or task.subtasks (postTask shape). */
export interface TaskDetailSubtaskPayload {
  id: string;
  title: string;
  completed: boolean;
  priority: string;
  status: string;
  dueDate: Date | null;
  assigneeName: string | null;
}

function normalizeDetailSubtask(st: unknown, index: number): TaskDetailSubtaskPayload {
  const row = st as Record<string, unknown>;
  const dueRaw = row.dueDate ?? row.DueDate ?? row.due_date;
  let dueDate: Date | null = null;
  if (dueRaw != null && dueRaw !== "") {
    const d = dueRaw instanceof Date ? dueRaw : new Date(String(dueRaw));
    dueDate = Number.isNaN(d.getTime()) ? null : d;
  }
  const completed = Boolean(row.completed ?? row.Completed);
  let status = String(row.status ?? row.Status ?? "").toLowerCase().trim();
  if (!status) {
    status = completed ? "done" : "to-do";
  } else if (status === "completed") {
    status = "done";
  } else if (status === "to-do" || status === "todo") {
    status = "to-do";
  }
  const pr = String(row.priority ?? row.Priority ?? "medium").toLowerCase();
  const priority = ["low", "medium", "high", "urgent"].includes(pr) ? pr : "medium";
  const assigneeName = (() => {
    const assignee = row.assignee as Record<string, unknown> | undefined;
    const n =
      row.assigneeName ??
      row.AssigneeName ??
      (assignee && typeof assignee.name === "string" ? assignee.name : null);
    const s = n != null ? String(n).trim() : "";
    return s.length > 0 ? s : null;
  })();
  return {
    id: String(row.id ?? row.subtaskId ?? row.SubtaskId ?? `subtask-${index}`),
    title: String(row.title ?? row.Title ?? "Untitled"),
    completed,
    priority,
    status,
    dueDate,
    assigneeName,
  };
}

/** Reads subtasks from top-level task array or from DetailsJson (matches postTask payload). */
export function extractSubtasksFromApiTask(task: unknown): TaskDetailSubtaskPayload[] {
  const t = task as Record<string, unknown>;
  const top = t.Subtasks ?? t.subtasks;
  if (Array.isArray(top) && top.length > 0) {
    return top.map((st, i) => normalizeDetailSubtask(st, i));
  }
  const details = parseDetailsJson(t.DetailsJson ?? t.detailsJson);
  return details.subtasks.map((st, i) => normalizeDetailSubtask(st, i));
}

/** API `totalTimeSpent` / `TotalTimeSpent` is elapsed seconds; `TaskTimeAnalytics.totalTimeSpent` is minutes. */
function mapApiTotalTimeSpentToMinutes(task: { TotalTimeSpent?: number; totalTimeSpent?: number }): number {
  const raw = task.TotalTimeSpent ?? task.totalTimeSpent;
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) return 0;
  return raw / 60;
}

type NormalizedTaskAssignee = {
  id?: string | number;
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  avatar?: string;
};

function parseTaskAssignees(task: any): NormalizedTaskAssignee[] {
  const normalize = (value: any): NormalizedTaskAssignee | null => {
    if (!value || typeof value !== "object") return null;
    const id = value.userId ?? value.id ?? value.assigneeId ?? value.AssigneeId;
    const nameRaw =
      value.assignedMemberNames ??
      value.name ??
      value.userName ??
      value.assigneeName ??
      value.AssigneeName;
    const name = nameRaw != null ? String(nameRaw).trim() : "";
    if (!name) return null;
    return {
      id: id != null ? id : undefined,
      name,
      email:
        value.email ??
        value.userEmail ??
        value.assigneeEmail ??
        value.AssigneeEmail ??
        undefined,
      role: value.role ?? value.userRole ?? undefined,
      status: value.status ?? undefined,
      avatar: value.avatar ?? undefined,
    };
  };

  const fromAssignee = Array.isArray(task.assignee)
    ? task.assignee.map(normalize).filter((entry): entry is NormalizedTaskAssignee => entry != null)
    : task.assignee
      ? [normalize(task.assignee)].filter((entry): entry is NormalizedTaskAssignee => entry != null)
      : [];
  if (fromAssignee.length > 0) return fromAssignee;

  const rawAssigneeIdsJson = task.assigneeIdsJson ?? task.AssigneeIdsJson;
  if (Array.isArray(rawAssigneeIdsJson)) {
    return rawAssigneeIdsJson
      .map(normalize)
      .filter((entry): entry is NormalizedTaskAssignee => entry != null);
  }
  if (typeof rawAssigneeIdsJson === "string" && rawAssigneeIdsJson.trim()) {
    try {
      const parsed = JSON.parse(rawAssigneeIdsJson);
      if (Array.isArray(parsed)) {
        return parsed
          .map(normalize)
          .filter((entry): entry is NormalizedTaskAssignee => entry != null);
      }
    } catch {
      return [];
    }
  }

  return [];
}

function mapApiTaskToAdminTask(task: any): AdminTask & { projectId?: string } {
  const details = parseDetailsJson(task.DetailsJson ?? task.detailsJson);
  const createdAt = task.CreatedAt ? new Date(task.CreatedAt) : new Date();
  const updatedAt = task.UpdatedAt ? new Date(task.UpdatedAt) : createdAt;
  const parsedAssignees = parseTaskAssignees(task);
  const primaryAssignee = parsedAssignees[0];
  const assigneeIdRaw =
    task.AssigneeId ?? task.assigneeId ?? task.AssigneeUserId ?? task.assigneeUserId;
  const assigneeIdFallbackRaw = primaryAssignee?.id;
  const effectiveAssigneeIdRaw =
    assigneeIdRaw != null && assigneeIdRaw !== "" ? assigneeIdRaw : assigneeIdFallbackRaw;
  const assigneeIdParsed =
    effectiveAssigneeIdRaw != null && effectiveAssigneeIdRaw !== "" ? Number(effectiveAssigneeIdRaw) : NaN;

  const numAID = Number(task.TaskAID ?? task.taskAId);
  const numTID = Number(task.TaskID ?? task.taskID);
  const hasAID = Number.isFinite(numAID) && numAID > 0;
  const hasTID = Number.isFinite(numTID) && numTID > 0;
  const rowId = hasAID
    ? String(numAID)
    : hasTID
      ? String(numTID)
      : String(task.id ?? Date.now());
  const patchTaskId = hasTID ? String(numTID) : undefined;

  return {
    id: rowId,
    ...(patchTaskId != null ? { patchTaskId } : {}),
    title: String(task.Title ?? task.title ?? "Untitled task"),
    description: String(task.Description ?? task.description ?? ""),
    status: mapApiStatus(task.Status ?? task.status),
    rawStatus: task.Status ?? task.status,
    startDate: task.StartDate ? new Date(task.StartDate) : null,
    priority: mapApiPriority(task.Priority ?? task.priority),
    assigneeId: Number.isFinite(assigneeIdParsed) && assigneeIdParsed > 0 ? assigneeIdParsed : null,
    assigneeName: (() => {
      const n = task.AssigneeName ?? task.assigneeName ?? task.AssigneeFullName ?? task.assigneeFullName;
      const s = n != null ? String(n).trim() : primaryAssignee?.name?.trim() ?? "";
      return s.length > 0 ? s : null;
    })(),
    assigneeEmail: (() => {
      const e = task.AssigneeEmail ?? task.assigneeEmail;
      const s = e != null ? String(e).trim() : primaryAssignee?.email?.trim() ?? "";
      return s.length > 0 ? s : null;
    })(),
    assignee: parsedAssignees,
    assigneeIdsJson:
      typeof (task.assigneeIdsJson ?? task.AssigneeIdsJson) === "string"
        ? String(task.assigneeIdsJson ?? task.AssigneeIdsJson)
        : null,
    createdBy: Number(task.createdByUserId ?? task.createdBy ?? 0),
    createdByName: String(
      task.CreatedByName ?? task.createdByName ?? task.CreatedByUserName ?? ""
    ).trim(),
    createdAt,
    updatedAt,
    dueDate: task.DueDate ? new Date(task.DueDate) : null,
    estimatedHours:
      typeof task.EstimatedHours === "number" ? task.EstimatedHours : task.estimatedHours ?? null,
    actualHours: null,
    tags: details.tags,
    notes: String(task.Notes ?? task.notes ?? ""),
    attachments: details.uploadedFiles,
    customFields: details.customFields,
    timeEntries: [],
    timeAnalytics: {
      taskId: rowId,
      totalTimeSpent: mapApiTotalTimeSpentToMinutes(task),
      estimatedTime:
        typeof task.EstimatedHours === "number" ? task.EstimatedHours * 60 : null,
      timeEfficiency: null,
      averageSessionDuration: 0,
      totalSessions: 0,
      timeThisWeek: 0,
      timeToday: 0,
      lastActivity: null,
      isActive: false,
    },
    projectId: String(task.ProjectID ?? task.projectId ?? ""),
  };
}

function mapHistory(history: any[]): TaskHistoryEvent[] {
  return (history || [])
    .map((item, index) => ({
      id: `history-${index}-${item.OccurredAt ?? ""}`,
      action: String(item.EventType ?? item.Title ?? "updated"),
      description: describeHistory(item),
      user: String(item.userName ?? item.UserName ?? "System"),
      timestamp: parseHistoryTime(item),
      metadata: {},
    }))
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}

function mapComments(comments: any[]): TaskCommentItem[] {
  return (comments || []).map((item, index) => ({
    id: String(item.commentId ?? item.CommentId ?? item.CommentID ?? `comment-${index}`),
    author: String(
      item.authorUserName ??
        item.authorName ??
        item.AuthorUserName ??
        item.Author ??
        "User"
    ),
    authorAvatar: undefined,
    contentHtml: String(
      item.contentHtml ?? item.ContentHtml ?? item.content ?? item.ContentText ?? ""
    ),
    contentText: String(item.contentText ?? item.ContentText ?? ""),
    timestamp: new Date(item.createdAt ?? item.CreatedAt ?? Date.now()),
    isAdmin: Boolean(item.isAdmin ?? false),
    attachments: (() => {
      let rawAttachments: any[] = [];

      if (Array.isArray(item.attachments)) {
        rawAttachments = item.attachments;
      } else if (typeof item.AttachmentsJson === "string" && item.AttachmentsJson.trim()) {
        try {
          const parsed = JSON.parse(item.AttachmentsJson);
          if (Array.isArray(parsed)) rawAttachments = parsed;
        } catch {
          rawAttachments = [];
        }
      } else if (typeof item.attachmentsJson === "string" && item.attachmentsJson.trim()) {
        try {
          const parsed = JSON.parse(item.attachmentsJson);
          if (Array.isArray(parsed)) rawAttachments = parsed;
        } catch {
          rawAttachments = [];
        }
      }

      return rawAttachments.map((a: any, aIndex: number) => ({
        id: String(a.id ?? a.attachmentId ?? `att-${index}-${aIndex}`),
        fileName: String(a.fileName ?? a.FileName ?? ""),
        fileType: String(a.fileType ?? a.FileType ?? ""),
        fileUrl: String(a.fileUrl ?? a.FileUrl ?? ""),
        fileSizeBytes: Number(a.fileSizeBytes ?? a.FileSizeBytes ?? 0),
      }));
    })(),
  }));
}

function mapMeetings(meetings: any[]): TaskMeetingItem[] {
  return (meetings || []).map((item, index) => {
    let participants: Array<{ userId: number; name: string }> = [];
    const rawParticipants =
      item.participants ??
      item.Participants ??
      item.ParticipantsJson ??
      item.participantsJson ??
      "[]";
    try {
      const resolveParticipantName = (p: any) =>
        String(
          p.name ??
            p.Name ??
            p.userName ??
            p.UserName ??
            p.fullName ??
            p.FullName ??
            p.participantName ??
            p.ParticipantName ??
            ""
        );

      if (Array.isArray(rawParticipants)) {
        participants = rawParticipants.map((p: any) => ({
          userId: Number(p.userId ?? p.UserId ?? 0),
          name: resolveParticipantName(p),
        }));
      } else if (typeof rawParticipants === "string") {
        const parsed = JSON.parse(rawParticipants);
        if (Array.isArray(parsed)) {
          participants = parsed.map((p: any) => ({
            userId: Number(p.userId ?? p.UserId ?? 0),
            name: resolveParticipantName(p),
          }));
        }
      }
    } catch {
      participants = [];
    }

    return {
      id: String(item.MeetingId ?? item.meetingId ?? `meeting-${index}`),
      taskId: Number(item.TaskID ?? item.taskId ?? 0),
      projectId: Number(item.ProjectID ?? item.projectId ?? 0),
      title: String(item.Title ?? item.title ?? ""),
      meetingDate: String(item.MeetingDate ?? item.meetingDate ?? ""),
      meetingTime: String(item.MeetingTime ?? item.meetingTime ?? ""),
      meetingUrl: String(item.MeetingUrl ?? item.meetingUrl ?? ""),
      notes: String(item.Notes ?? item.notes ?? ""),
      participants,
      createdAt: new Date(item.CreatedAt ?? item.createdAt ?? Date.now()),
      updatedAt: item.UpdatedAt || item.updatedAt ? new Date(item.UpdatedAt ?? item.updatedAt) : null,
    };
  });
}

function mapTimerLogs(items: any[]): TaskTimerLogItem[] {
  return (items || [])
    .map((item) => {
      const occurredAt =
        parseApiDate(item.OccurredAt ?? item.occurredAt) ??
        parseApiDate(item.RecordedAt ?? item.recordedAt) ??
        parseApiDate(item.StartTime ?? item.startTime);
      if (!occurredAt) return null;

      const startTime = parseApiDate(item.StartTime ?? item.startTime);
      const endTime = parseApiDate(item.EndTime ?? item.endTime);
      const recordedAt =
        parseApiDate(item.RecordedAt ?? item.recordedAt) ?? occurredAt;

      return {
        action: String(item.Action ?? item.action ?? "").toLowerCase(),
        note: String(item.Note ?? item.note ?? ""),
        occurredAt,
        startTime,
        endTime,
        recordedAt,
        actorUserId: Number(item.ActorUserId ?? item.actorUserId ?? 0),
        userName: String(item.UserName ?? item.userName ?? "User"),
        subtaskId:
          item.SubtaskId ?? item.subtaskId
            ? String(item.SubtaskId ?? item.subtaskId)
            : null,
      } satisfies TaskTimerLogItem;
    })
    .filter((row): row is TaskTimerLogItem => row != null && Boolean(row.action));
}

export interface SubtaskTimerState {
  /** Sum of all completed pause/stop legs for the subtask (ms). */
  accumulatedMs: number;
  /** True when the subtask's latest event is an unclosed `start`. */
  running: boolean;
  /** Wall-clock ms of the current running segment's start (null when not running). */
  anchorMs: number | null;
}

/**
 * Roll up the full task timer log into per-subtask totals. Each pause/stop row
 * carries a completed startTime→endTime leg; a subtask is "running" when its most
 * recent row is a `start` with no closing pause/stop after it.
 */
export function computeSubtaskTimers(logs: TaskTimerLogItem[]): Map<string, SubtaskTimerState> {
  const bySub = new Map<string, TaskTimerLogItem[]>();
  for (const l of logs) {
    if (!l.subtaskId) continue;
    const arr = bySub.get(l.subtaskId) ?? [];
    arr.push(l);
    bySub.set(l.subtaskId, arr);
  }

  const out = new Map<string, SubtaskTimerState>();
  for (const [id, arr] of bySub) {
    const accumulatedMs = arr.reduce((sum, log) => {
      const act = log.action.toLowerCase();
      if ((act === "pause" || act === "stop") && log.startTime && log.endTime) {
        return sum + Math.max(0, log.endTime.getTime() - log.startTime.getTime());
      }
      return sum;
    }, 0);

    const asc = sortTimerLogsChronologically(arr);
    const last = asc[asc.length - 1];
    const running = !!last && last.action.toLowerCase() === "start";
    const anchorMs = running
      ? (last.startTime ? last.startTime.getTime() : last.occurredAt.getTime())
      : null;

    out.set(id, { accumulatedMs, running, anchorMs });
  }
  return out;
}

class TaskDetailsApiService {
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

    const response = await fetch(url, config);
    const data = await response.json();
    if (!response.ok) {
      throw new ApiError(
        data.message || `HTTP error! status: ${response.status}`,
        data.statusCode || response.status
      );
    }
    return data;
  }

  async getTaskDetails(taskId: string | number): Promise<{
    task: AdminTask & { projectId?: string };
    history: TaskHistoryEvent[];
    comments: TaskCommentItem[];
    subtasks: TaskDetailSubtaskPayload[];
  }> {
    const response = await this.fetchApi<ApiResponse<ApiTaskDetailsPayload>>(
      API_CONFIG.PROJECT_TASKS.DETAILS(taskId),
      { method: "GET" }
    );
    if (!response.success || !response.data?.task) {
      throw new ApiError(response.message || "Failed to load task details");
    }

    const rawTask = response.data.task;
    return {
      task: mapApiTaskToAdminTask(rawTask),
      history: mapHistory(response.data.history || []),
      comments: mapComments(response.data.comments || []),
      subtasks: extractSubtasksFromApiTask(rawTask),
    };
  }

  async getTaskComments(taskId: string | number, projectId: string | number): Promise<TaskCommentItem[]> {
    const response = await this.fetchApi<ApiResponse<any[]>>(
      API_CONFIG.PROJECT_TASKS.COMMENTS(taskId, projectId),
      { method: "GET" }
    );
    if (!response.success || !Array.isArray(response.data)) return [];
    return mapComments(response.data);
  }

  async postTaskComment(payload: PostTaskCommentPayload): Promise<TaskCommentItem | null> {
    const response = await this.fetchApi<ApiResponse<any>>(
      API_CONFIG.PROJECT_TASKS.POST_COMMENT,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    if (!response.success) {
      throw new ApiError(response.message || "Failed to post comment");
    }
    if (!response.data) return null;
    const mapped = mapComments([response.data]);
    return mapped[0] ?? null;
  }

  async getTaskMeetings(projectId: string | number): Promise<TaskMeetingItem[]> {
    const response = await this.fetchApi<ApiResponse<any[]>>(
      API_CONFIG.PROJECT_TASKS.MEETINGS(projectId),
      { method: "GET" }
    );
    if (!response.success || !Array.isArray(response.data)) return [];
    return mapMeetings(response.data);
  }

  async postTaskMeeting(payload: PostTaskMeetingPayload): Promise<TaskMeetingItem | null> {
    const response = await this.fetchApi<ApiResponse<any>>(
      API_CONFIG.PROJECT_TASKS.POST_MEETING,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    if (!response.success) {
      throw new ApiError(response.message || "Failed to post meeting");
    }
    if (!response.data) return null;
    const mapped = mapMeetings([response.data]);
    return mapped[0] ?? null;
  }

  async postTaskTimerAction(payload: PostTaskTimerActionPayload): Promise<void> {
    const response = await this.fetchApi<ApiResponse<unknown>>(
      API_CONFIG.PROJECT_TASKS.POST_TIMER_ACTION,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    if (!response.success) {
      throw new ApiError(response.message || "Failed to post timer action");
    }
  }

  async getTaskTimerLog(taskId: string | number, projectId: string | number): Promise<TaskTimerLogItem[]> {
    const response = await this.fetchApi<ApiResponse<unknown>>(
      API_CONFIG.PROJECT_TASKS.TIMER_LOG(taskId, projectId),
      { method: "GET" }
    );
    if (response.success === false) return [];
    return mapTimerLogs(normalizeTimerLogPayload(response.data));
  }

  /**
   * Toggle a subtask's completed flag (SP_TaskSubtask 730). Returns the task's full,
   * updated subtask list (authoritative — the SP echoes DetailsJson.subtasks back).
   */
  async setSubtaskCompleted(payload: {
    taskId: number;
    projectId: number;
    subtaskId: string;
    completed: boolean;
  }): Promise<TaskDetailSubtaskPayload[]> {
    const response = await this.fetchApi<ApiResponse<{ subtasks?: unknown }>>(
      API_CONFIG.PROJECT_TASKS.PATCH_SUBTASK,
      { method: "POST", body: JSON.stringify(payload) }
    );
    if (!response.success) {
      throw new ApiError(response.message || "Failed to update subtask");
    }
    const raw = (response.data as { subtasks?: unknown } | undefined)?.subtasks;
    const arr: unknown[] =
      typeof raw === "string" ? JSON.parse(raw) : Array.isArray(raw) ? raw : [];
    return arr.map((st, i) => normalizeDetailSubtask(st, i));
  }
}

export const taskDetailsApi = new TaskDetailsApiService();

