import { useQuery } from 'react-query';

import type { AdminTask } from '@/types/adminTask';
import {
  taskDetailsApi,
  type TaskCommentItem,
  type TaskHistoryEvent,
  type TaskDetailSubtaskPayload,
  type TaskTimerLogItem,
} from '@/services/task-details-service';
import { getPatchTaskStatusHeaderId } from '@/services/project-task-service';
import { fetchRunningTasks, type RunningTaskItem } from '@/services/runningTasksApi';

function parsePositiveNumber(value: unknown): number | null {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

export const taskDetailsQueryKeys = {
  all: ['task-details'] as const,
  detail: (taskId: string, projectIdHint?: string) =>
    [...taskDetailsQueryKeys.all, taskId, projectIdHint ?? ''] as const,
};

export type TaskDetailsQueryData = {
  task: AdminTask & { projectId?: string };
  history: TaskHistoryEvent[];
  comments: TaskCommentItem[];
  subtasks: TaskDetailSubtaskPayload[];
  timerLogs: TaskTimerLogItem[];
  /** When set, timer log was fetched and should be applied to timer context */
  timerRestoreProjectId: string | null;
  /** Matching row from `/getRunningTask` for this task (if any). */
  runningTask: RunningTaskItem | null;
};

function matchRunningTask(
  task: AdminTask & { projectId?: string },
  rows: RunningTaskItem[]
): RunningTaskItem | null {
  const uiId = String(task.id);
  const patchId = task.patchTaskId ? String(task.patchTaskId) : null;
  const headerId = String(getPatchTaskStatusHeaderId(task));
  return (
    rows.find(
      (r) =>
        r.id === uiId ||
        r.id === headerId ||
        (patchId != null && (r.id === patchId || r.patchTaskId === patchId)) ||
        (r.patchTaskId != null &&
          (r.patchTaskId === uiId || r.patchTaskId === headerId || r.patchTaskId === patchId))
    ) ?? null
  );
}

async function fetchTaskDetailsBundle(
  taskId: string,
  projectIdHint?: string
): Promise<TaskDetailsQueryData> {
  const res = await taskDetailsApi.getTaskDetails(taskId);
  const resolvedProjectId = res.task.projectId ?? projectIdHint;
  const numericProjectId = parsePositiveNumber(resolvedProjectId);
  const numericTimerTaskId = parsePositiveNumber(getPatchTaskStatusHeaderId(res.task));

  let timerLogs: TaskTimerLogItem[] = [];
  let timerRestoreProjectId: string | null = null;
  let runningTask: RunningTaskItem | null = null;

  if (numericTimerTaskId != null && numericProjectId != null) {
    const [logsResult, runningResult] = await Promise.allSettled([
      taskDetailsApi.getTaskTimerLog(numericTimerTaskId, numericProjectId),
      fetchRunningTasks(numericProjectId),
    ]);

    if (logsResult.status === 'fulfilled') {
      timerLogs = logsResult.value;
      timerRestoreProjectId = String(numericProjectId);
    }

    if (runningResult.status === 'fulfilled') {
      runningTask = matchRunningTask(res.task, runningResult.value);
      if (!timerRestoreProjectId) {
        timerRestoreProjectId = String(numericProjectId);
      }
    }
  }

  return {
    task: res.task,
    history: res.history,
    comments: res.comments,
    subtasks: res.subtasks,
    timerLogs,
    timerRestoreProjectId,
    runningTask,
  };
}

type UseTaskDetailsQueryOptions = {
  projectIdHint?: string;
  enabled?: boolean;
};

export function useTaskDetailsQuery(taskId: string | undefined, options?: UseTaskDetailsQueryOptions) {
  const { projectIdHint, enabled = true } = options ?? {};
  const id = taskId?.trim() ?? '';

  return useQuery<TaskDetailsQueryData, Error>(
    taskDetailsQueryKeys.detail(id, projectIdHint),
    () => fetchTaskDetailsBundle(id, projectIdHint),
    {
      enabled: enabled && id.length > 0,
      staleTime: 60 * 1000,
      retry: 1,
    }
  );
}
