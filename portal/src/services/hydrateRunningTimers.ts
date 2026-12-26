import type { AdminTask } from "@/types/adminTask";
import { apiService } from "@/services/api";
import {
  getPatchTaskStatusHeaderId,
  projectTaskApi,
} from "@/services/project-task-service";
import {
  computeTimerSyncFromLogs,
  mergeTimerSyncRespectingLocalSession,
  parseApiDate,
  sanitizeRunningStartedAtMs,
  taskDetailsApi,
  type LocalTimerSlice,
} from "@/services/task-details-service";
import {
  fetchRunningTasks,
  type RunningTaskItem,
} from "@/services/runningTasksApi";
import type { ProjectTask } from "@/renderer/features/project-management/pages/ProjectDetails/types";

type SyncTimerFn = (
  task: AdminTask,
  options: {
    projectName?: string;
    projectId?: string;
    running: boolean;
    startedAtMs: number | null;
    accumulatedMs: number;
  }
) => void;

type RemoveTimerFn = (taskId: string) => void;

const SKIP_STATUSES = new Set(["completed", "cancelled", "canceled"]);

/** Minimal AdminTask shape for TimerContext rows (list APIs don't return full analytics). */
function toAdminTask(task: ProjectTask): AdminTask {
  const now = new Date();
  return {
    id: task.id,
    patchTaskId: task.patchTaskId,
    title: task.title,
    description: task.description ?? "",
    status: "in-progress",
    priority: (task.priority as AdminTask["priority"]) ?? "medium",
    assigneeId: null,
    assigneeName: null,
    assigneeEmail: null,
    createdBy: 0,
    createdByName: "",
    createdAt: now,
    updatedAt: now,
    dueDate: task.dueDate?.end ?? null,
    estimatedHours: task.estimatedHours ?? null,
    actualHours: null,
    tags: task.labels ?? [],
    notes: "",
    attachments: [],
    timeEntries: [],
    timeAnalytics: {
      taskId: task.id,
      totalTimeSpent: 0,
      estimatedTime: null,
      timeEfficiency: null,
      averageSessionDuration: 0,
      totalSessions: 0,
      timeThisWeek: 0,
      timeToday: 0,
      lastActivity: null,
      isActive: false,
    },
  };
}

function toAdminTaskFromRunning(row: RunningTaskItem): AdminTask {
  const now = new Date();
  return {
    id: row.id,
    patchTaskId: row.patchTaskId,
    title: row.title,
    description: row.description ?? "",
    status: "in-progress",
    priority: (row.priority as AdminTask["priority"]) ?? "medium",
    assigneeId: null,
    assigneeName: null,
    assigneeEmail: null,
    createdBy: 0,
    createdByName: "",
    createdAt: now,
    updatedAt: now,
    dueDate: row.dueDate ? new Date(row.dueDate) : null,
    estimatedHours: row.estimatedHours ?? null,
    actualHours: null,
    tags: [],
    notes: row.notes ?? "",
    attachments: [],
    timeEntries: [],
    timeAnalytics: {
      taskId: row.id,
      totalTimeSpent: 0,
      estimatedTime: null,
      timeEfficiency: null,
      averageSessionDuration: 0,
      totalSessions: 0,
      timeThisWeek: 0,
      timeToday: 0,
      lastActivity: null,
      isActive: row.running,
    },
  };
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  let index = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      results[current] = await worker(items[current]);
    }
  });
  await Promise.all(runners);
  return results;
}

function findRunningRow(
  task: ProjectTask,
  byKey: Map<string, RunningTaskItem>
): RunningTaskItem | undefined {
  const keys = [
    task.id,
    task.patchTaskId,
    getPatchTaskStatusHeaderId(task),
  ].filter(Boolean) as string[];
  for (const key of keys) {
    const hit = byKey.get(String(key));
    if (hit) return hit;
  }
  return undefined;
}

function runningTaskSyncOptions(row: RunningTaskItem | undefined): {
  runningTaskStartedAtMs: number | null;
  runningTaskElapsedMs: number | null;
  runningAccumulatedMs: number;
} {
  if (!row || row.running === false) {
    return {
      runningTaskStartedAtMs: null,
      runningTaskElapsedMs: null,
      runningAccumulatedMs: 0,
    };
  }
  const started = row.startedAt ? parseApiDate(row.startedAt) : null;
  return {
    runningTaskStartedAtMs: started ? started.getTime() : null,
    runningTaskElapsedMs:
      row.elapsedMs != null && Number.isFinite(row.elapsedMs)
        ? Math.max(0, row.elapsedMs)
        : null,
    runningAccumulatedMs:
      row.accumulatedMs != null && Number.isFinite(row.accumulatedMs)
        ? Math.max(0, row.accumulatedMs)
        : 0,
  };
}

/**
 * After refresh, TimerContext is empty until a task details page restores from
 * getTaskTimerLog. Rehydrate every open timer by:
 *   getRunningTask (elapsedSeconds preferred) + getAssignedTasks + getTaskTimerLog
 */
export async function hydrateRunningTimersFromApi(options: {
  getExisting: () => LocalTimerSlice[];
  syncTimerState: SyncTimerFn;
  removeTimer: RemoveTimerFn;
  signal?: AbortSignal;
}): Promise<number> {
  const userId = apiService.getCurrentUserId();
  if (!userId) return 0;

  const [assigned, runningList] = await Promise.all([
    projectTaskApi.getAssignedTasksByUser(userId),
    fetchRunningTasks().catch(() => [] as RunningTaskItem[]),
  ]);
  if (options.signal?.aborted) return 0;

  const runningByKey = new Map<string, RunningTaskItem>();
  for (const row of runningList) {
    if (row.id) runningByKey.set(String(row.id), row);
    if (row.patchTaskId) runningByKey.set(String(row.patchTaskId), row);
  }

  const candidates = assigned.filter((t) => {
    if (!t.projectId || Number(t.projectId) <= 0) return false;
    const status = String(t.status ?? "").toLowerCase();
    return !SKIP_STATUSES.has(status);
  });

  const restoredIds = new Set<string>();
  let restored = 0;

  await mapPool(candidates, 6, async (task) => {
    if (options.signal?.aborted) return;
    try {
      const apiTaskId = getPatchTaskStatusHeaderId(task);
      const projectId = Number(task.projectId);
      if (!Number.isFinite(projectId) || projectId <= 0) return;

      const runningRow = findRunningRow(task, runningByKey);
      const {
        runningTaskStartedAtMs,
        runningTaskElapsedMs,
        runningAccumulatedMs,
      } = runningTaskSyncOptions(runningRow);

      const logs = await taskDetailsApi.getTaskTimerLog(apiTaskId, projectId);
      if (options.signal?.aborted) return;

      const existing = options.getExisting().find((t) => t.taskId === task.id);
      const createdMs = (() => {
        const c = task.createdAt;
        if (!c) return null;
        const t = c instanceof Date ? c.getTime() : Date.parse(String(c));
        return Number.isFinite(t) ? t : null;
      })();

      const raw = computeTimerSyncFromLogs(logs, {
        notBeforeMs: createdMs,
        runningTaskStartedAtMs,
        runningTaskElapsedMs,
      });

      // Prefer API accumulated when logs under-report the current block.
      if (
        raw.kind === "sync" &&
        runningAccumulatedMs > 0 &&
        runningAccumulatedMs > raw.accumulatedMs
      ) {
        raw.accumulatedMs = runningAccumulatedMs;
      }

      // getRunningTask says live but logs lagged / empty — force a running sync.
      if (
        raw.kind === "remove" &&
        runningRow?.running &&
        (runningTaskElapsedMs != null || runningTaskStartedAtMs != null)
      ) {
        const startedAtMs = sanitizeRunningStartedAtMs({
          startedAtMs:
            runningTaskElapsedMs != null
              ? Date.now() - runningTaskElapsedMs
              : runningTaskStartedAtMs,
          accumulatedMs: runningAccumulatedMs,
          runningTaskElapsedMs,
          notBeforeMs: createdMs,
        });
        options.syncTimerState(toAdminTask(task), {
          projectId: String(projectId),
          projectName: runningRow.projectName,
          running: true,
          startedAtMs: startedAtMs ?? Date.now(),
          accumulatedMs: runningAccumulatedMs,
        });
        restoredIds.add(task.id);
        restored += 1;
        return;
      }

      const result = mergeTimerSyncRespectingLocalSession(task.id, raw, existing);

      if (result.kind === "remove") {
        if (existing) options.removeTimer(task.id);
        return;
      }

      const safeStarted =
        result.running
          ? sanitizeRunningStartedAtMs({
              startedAtMs: result.startedAtMs,
              accumulatedMs: result.accumulatedMs,
              runningTaskElapsedMs,
              notBeforeMs: createdMs,
            })
          : result.startedAtMs;

      options.syncTimerState(toAdminTask(task), {
        projectId: String(projectId),
        projectName: runningRow?.projectName,
        running: result.running,
        startedAtMs: safeStarted,
        accumulatedMs: result.accumulatedMs,
      });
      restoredIds.add(task.id);
      restored += 1;
    } catch {
      // Per-task failures are non-fatal; other timers can still restore.
    }
  });

  // Restore running rows that were not in the assigned-task list.
  for (const row of runningList) {
    if (options.signal?.aborted) break;
    if (!row.running) continue;
    if (restoredIds.has(row.id)) continue;
    if (row.patchTaskId && restoredIds.has(row.patchTaskId)) continue;

    const projectId = Number(row.projectId);
    if (!Number.isFinite(projectId) || projectId <= 0) continue;

    const {
      runningTaskStartedAtMs,
      runningTaskElapsedMs,
      runningAccumulatedMs,
    } = runningTaskSyncOptions(row);

    try {
      const apiTaskId = row.patchTaskId || row.id;
      const logs = await taskDetailsApi.getTaskTimerLog(apiTaskId, projectId);
      if (options.signal?.aborted) return restored;

      const raw = computeTimerSyncFromLogs(logs, {
        runningTaskStartedAtMs,
        runningTaskElapsedMs,
      });

      let startedAtMs: number | null = null;
      let accumulatedMs = runningAccumulatedMs;
      let running = true;

      if (raw.kind === "sync") {
        running = raw.running;
        accumulatedMs = Math.max(raw.accumulatedMs, runningAccumulatedMs);
        startedAtMs = raw.startedAtMs;
      } else {
        startedAtMs =
          runningTaskElapsedMs != null
            ? Date.now() - runningTaskElapsedMs
            : runningTaskStartedAtMs;
      }

      if (!running && accumulatedMs <= 0) continue;

      const safeStarted = running
        ? sanitizeRunningStartedAtMs({
            startedAtMs,
            accumulatedMs,
            runningTaskElapsedMs,
          })
        : null;

      options.syncTimerState(toAdminTaskFromRunning(row), {
        projectId: String(projectId),
        projectName: row.projectName,
        running,
        startedAtMs: safeStarted ?? (running ? Date.now() : null),
        accumulatedMs,
      });
      restoredIds.add(row.id);
      restored += 1;
    } catch {
      // Fall back: restore from getRunningTask snapshot alone.
      if (runningTaskElapsedMs != null || runningTaskStartedAtMs != null) {
        const startedAtMs = sanitizeRunningStartedAtMs({
          startedAtMs:
            runningTaskElapsedMs != null
              ? Date.now() - runningTaskElapsedMs
              : runningTaskStartedAtMs,
          accumulatedMs: runningAccumulatedMs,
          runningTaskElapsedMs,
        });
        options.syncTimerState(toAdminTaskFromRunning(row), {
          projectId: String(projectId),
          projectName: row.projectName,
          running: true,
          startedAtMs: startedAtMs ?? Date.now(),
          accumulatedMs: runningAccumulatedMs,
        });
        restored += 1;
      }
    }
  }

  return restored;
}
