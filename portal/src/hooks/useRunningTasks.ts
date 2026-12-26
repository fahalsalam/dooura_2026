import { useMemo } from "react";
import { useQuery } from "react-query";
import { useTimerContext } from "@/context/TimerContext";
import {
  fetchRunningTasks,
  mergeRunningTasksWithLocal,
  type LocalRunningTimerInput,
} from "@/services/runningTasksApi";

/**
 * Running Tasks page — loads `/getRunningTask` and unions it with TimerContext
 * so multi-timer sessions match the Working menu even when the API returns a
 * single "current" row.
 */
export function useRunningTasks(projectId?: number | null, enabled = true) {
  const { timers } = useTimerContext();

  const query = useQuery(
    ["running-tasks", projectId ?? "all"],
    () => fetchRunningTasks(projectId),
    {
      enabled,
      staleTime: 10_000,
      refetchInterval: 20_000,
      refetchOnWindowFocus: true,
      retry: 1,
    }
  );

  const localTimers = useMemo<LocalRunningTimerInput[]>(
    () =>
      timers.map((t) => ({
        taskId: t.taskId,
        patchTaskId: t.task.patchTaskId ? String(t.task.patchTaskId) : undefined,
        title: t.taskTitle,
        projectId: t.projectId,
        projectName: t.projectName,
        status: t.task.status,
        priority: t.task.priority,
        description: t.task.description,
        notes: t.task.notes,
        estimatedHours: t.task.estimatedHours ?? undefined,
        dueDate: t.task.dueDate ? t.task.dueDate.toISOString() : null,
        running: t.running,
        startedAtMs: t.startedAtMs,
        accumulatedMs: t.accumulatedMs,
      })),
    [timers]
  );

  const data = useMemo(
    () =>
      mergeRunningTasksWithLocal(query.data ?? [], localTimers, projectId),
    [query.data, localTimers, projectId]
  );

  return {
    ...query,
    data,
  };
}
