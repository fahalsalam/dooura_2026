import { useEffect, useCallback, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useQueryClient } from "react-query";

import TaskDetailsPage from "@/renderer/features/task/task-details/TaskDetailsPage";
import { AdminTask, AdminTaskStatus } from "@/types/adminTask";
import { useTimerContext } from "@/context/TimerContext";
import {
  taskDetailsApi,
  TaskTimerLogItem,
  computeTimerSyncFromLogs,
  mergeTimerSyncRespectingLocalSession,
  parseApiDate,
  sanitizeRunningStartedAtMs,
  shouldSkipTimerRestoreForStaleLogsAfterLocalStart,
} from "@/services/task-details-service";
import {
  getPatchTaskStatusHeaderId,
  mapAdminTaskStatusToPatchApi,
  projectTaskApi,
} from "@/services/project-task-service";
import { apiService } from "@/services/api";
import {
  useTaskDetailsQuery,
  taskDetailsQueryKeys,
  type TaskDetailsQueryData,
} from "@/hooks/useTaskDetailsQuery";
import { TaskDialog } from "@/renderer/features/task/pages/task-form/TaskDialog";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Page } from "@/components/page/Page";
import { Skeleton } from "@/components/ui/skeleton";
import { showToast } from "@/services";

export function TaskDetailsModule() {
  const { taskId: routeTaskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const loadErrorHandledRef = useRef(false);
  /** Client anchor for a new running session (avoids skewed server StartTime after refetch). */
  const freshSessionClientAnchorMsRef = useRef<number | null>(null);
  /** Prior elapsed after Stop, so the next Start continues instead of resetting to 0. */
  const stoppedAccumulatedByTaskRef = useRef<Map<string, number>>(new Map());
  const state = location.state as {
    task?: AdminTask & { projectId?: string };
    projectId?: string;
    fromDashboard?: boolean;
    from?: string;
  } | undefined;
  const projectIdHint = state?.projectId;
  const fromDashboard = state?.fromDashboard === true;
  // Explicit origin path (e.g. the project List tab) so Back returns there.
  const backOverride =
    typeof state?.from === "string" && state.from ? state.from : null;
  const isTasksRoute = location.pathname.startsWith("/app/tasks");
  const baseRoute = isTasksRoute ? "/app/tasks" : "/app/task-management";

  const queryClient = useQueryClient();
  const detailsQuery = useTaskDetailsQuery(routeTaskId, {
    projectIdHint,
    enabled: Boolean(routeTaskId),
  });

  const task = detailsQuery.data?.task ?? null;
  const history = detailsQuery.data?.history ?? [];
  const initialComments = detailsQuery.data?.comments ?? [];
  const initialSubtasks = detailsQuery.data?.subtasks ?? [];
  const projectId = task?.projectId ?? projectIdHint;

  const { timers, startTimer, pauseTimer, removeTimer, hasTimer, syncTimerState, getElapsedMs } =
    useTimerContext();
  /** Avoid re-running log restore whenever `timers` identity changes (sync feedback loop). */
  const timersRef = useRef(timers);
  useEffect(() => {
    timersRef.current = timers;
  }, [timers]);

  const parsePositiveNumber = (value: unknown): number | null => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return parsed;
  };

  const navigateBackAfterChange = useCallback(() => {
    navigate(
      backOverride
        ? backOverride
        : fromDashboard
          ? "/app/admin"
          : projectId
            ? `/app/board?project=${projectId}`
            : baseRoute
    );
  }, [backOverride, fromDashboard, projectId, baseRoute, navigate]);

  const restoreTimerStateFromLogs = useCallback(
    (
      taskToRestore: AdminTask & { projectId?: string },
      projectIdToRestore: string | undefined,
      logs: TaskTimerLogItem[],
      runningTask?: {
        running?: boolean;
        startedAt?: string | null;
        elapsedMs?: number;
      } | null
    ) => {
      const taskKey = taskToRestore.id;
      const anchor = freshSessionClientAnchorMsRef.current;
      const existing = timersRef.current.find((t) => t.taskId === taskKey);

      let runningTaskStartedAtMs: number | null = null;
      if (runningTask?.startedAt) {
        const parsed = parseApiDate(runningTask.startedAt);
        if (parsed) runningTaskStartedAtMs = parsed.getTime();
      }
      const runningTaskElapsedMs =
        runningTask?.elapsedMs != null && Number.isFinite(runningTask.elapsedMs)
          ? Math.max(0, runningTask.elapsedMs)
          : null;

      const createdMs = (() => {
        const c = taskToRestore.createdAt;
        if (!c) return null;
        const t = c instanceof Date ? c.getTime() : Date.parse(String(c));
        return Number.isFinite(t) ? t : null;
      })();

      const raw = computeTimerSyncFromLogs(logs, {
        clientAnchorMsForFreshRun: anchor,
        runningTaskStartedAtMs:
          runningTask?.running === false ? null : runningTaskStartedAtMs,
        runningTaskElapsedMs:
          runningTask?.running === false ? null : runningTaskElapsedMs,
        notBeforeMs: createdMs,
      });

      if (shouldSkipTimerRestoreForStaleLogsAfterLocalStart(anchor, existing, raw)) {
        return;
      }

      const result = mergeTimerSyncRespectingLocalSession(taskKey, raw, existing);

      if (result.kind === "remove") {
        // If getRunningTask still says this task is live, don't wipe local state.
        if (runningTask?.running) {
          const startedAtMs = sanitizeRunningStartedAtMs({
            startedAtMs:
              existing?.startedAtMs ??
              (runningTaskElapsedMs != null
                ? Date.now() - runningTaskElapsedMs
                : runningTaskStartedAtMs),
            accumulatedMs: existing?.accumulatedMs ?? 0,
            runningTaskElapsedMs,
            notBeforeMs: createdMs,
          });
          syncTimerState(taskToRestore, {
            projectId: projectIdToRestore,
            running: true,
            startedAtMs: startedAtMs ?? Date.now(),
            accumulatedMs: existing?.accumulatedMs ?? 0,
          });
          return;
        }
        freshSessionClientAnchorMsRef.current = null;
        removeTimer(taskKey);
        return;
      }

      const projectName =
        (taskToRestore as AdminTask & { projectName?: string }).projectName ??
        (taskToRestore as AdminTask & { costCenter?: string }).costCenter ??
        undefined;

      const safeStartedAt =
        result.running
          ? sanitizeRunningStartedAtMs({
              startedAtMs: result.startedAtMs,
              accumulatedMs: result.accumulatedMs,
              runningTaskElapsedMs,
              notBeforeMs: createdMs,
            })
          : result.startedAtMs;

      syncTimerState(taskToRestore, {
        projectName,
        projectId: projectIdToRestore,
        running: result.running,
        startedAtMs: safeStartedAt,
        accumulatedMs: result.accumulatedMs,
      });
    },
    [removeTimer, syncTimerState]
  );

  /** Reset error latch and client start anchor only when switching tasks — not when `projectIdHint` resolves. */
  useEffect(() => {
    loadErrorHandledRef.current = false;
    freshSessionClientAnchorMsRef.current = null;
  }, [routeTaskId]);

  useEffect(() => {
    if (!routeTaskId) {
      navigate(fromDashboard ? "/app/admin" : baseRoute, { replace: true });
    }
  }, [routeTaskId, fromDashboard, navigate, baseRoute]);

  useEffect(() => {
    if (!detailsQuery.isError || loadErrorHandledRef.current) return;
    loadErrorHandledRef.current = true;
    console.error("Failed to fetch task details:", detailsQuery.error);
    toast.error("Failed to load task details");
    navigate(fromDashboard ? "/app/admin" : baseRoute, {
      replace: true,
    });
  }, [detailsQuery.isError, detailsQuery.error, fromDashboard, navigate, baseRoute]);

  useEffect(() => {
    const data = detailsQuery.data;
    if (!data?.timerRestoreProjectId) return;
    restoreTimerStateFromLogs(
      data.task,
      data.timerRestoreProjectId,
      data.timerLogs,
      data.runningTask
    );
  }, [detailsQuery.data, restoreTimerStateFromLogs]);

  const handleEditTask = useCallback(() => setEditDialogOpen(true), []);

  const handleDeleteTask = useCallback((_taskIdToDelete: string) => {
    setDeleteDialogOpen(true);
  }, []);

  const confirmDeleteTask = useCallback(async () => {
    if (!task) return;
    setDeleting(true);
    try {
      const taskId = getPatchTaskStatusHeaderId(task);
      await projectTaskApi.deleteTask(taskId);
      showToast.taskDeleted(task.title);
      setDeleteDialogOpen(false);
      void queryClient.invalidateQueries(["admin-tasks"]);
      void queryClient.invalidateQueries(["project-tasks"]);
      navigateBackAfterChange();
    } catch (error) {
      console.error("Failed to delete task:", error);
      toast.error("Unable to delete task", {
        description: error instanceof Error ? error.message : "Failed to delete task.",
      });
    } finally {
      setDeleting(false);
    }
  }, [task, queryClient, navigateBackAfterChange]);

  const handleStartTimer = useCallback(
    async (taskKey: string, note: string) => {
      try {
        if (!task || !routeTaskId) return;
        const numericTimerTaskId = parsePositiveNumber(getPatchTaskStatusHeaderId(task));
        const numericProjectId = parsePositiveNumber(projectId ?? task.projectId);
        if (numericTimerTaskId == null || numericProjectId == null) {
          toast.error("Unable to start timer", {
            description: "Invalid task or project ID.",
          });
          return;
        }

        const occurredAt = new Date().toISOString();
        await taskDetailsApi.postTaskTimerAction({
          taskId: numericTimerTaskId,
          projectId: numericProjectId,
          action: "start",
          note,
          occurredAt,
          startTime: occurredAt,
          endTime: null,
        });

        // Starting work implies the task is in progress — move status when needed.
        if (task.status !== "in-progress") {
          const actorUserId = Number(apiService.getUserData()?.userId ?? 0);
          if (actorUserId > 0) {
            try {
              await projectTaskApi.patchTaskStatus(getPatchTaskStatusHeaderId(task), {
                status: mapAdminTaskStatusToPatchApi("in-progress"),
                actorUserId,
              });
              const key = taskDetailsQueryKeys.detail(String(routeTaskId), projectIdHint);
              queryClient.setQueryData<TaskDetailsQueryData | undefined>(key, (prev) =>
                prev
                  ? {
                      ...prev,
                      task: {
                        ...prev.task,
                        status: "in-progress",
                        updatedAt: new Date(),
                      },
                    }
                  : prev
              );
            } catch (statusError) {
              console.error("Failed to move task to in-progress on timer start:", statusError);
              toast.error("Timer started, but status was not updated to In progress", {
                description:
                  statusError instanceof Error
                    ? statusError.message
                    : "Failed to update task status.",
              });
            }
          }
        }

        const wasNewSession = !hasTimer(taskKey);
        const projectName =
          (task as AdminTask & { projectName?: string }).projectName ??
          (task as AdminTask & { costCenter?: string }).costCenter ??
          undefined;
        const seedAccumulated =
          stoppedAccumulatedByTaskRef.current.get(taskKey) ?? 0;
        stoppedAccumulatedByTaskRef.current.delete(taskKey);
        startTimer(task, projectName, projectId ?? undefined, seedAccumulated);
        /** Every successful start (including resume) needs a client anchor so restore does not re-apply a bad server `startTime` when `accumulatedMs` > 0. */
        freshSessionClientAnchorMsRef.current = Date.now();
        toast.success(wasNewSession ? "Timer started" : "Timer resumed", { description: note });
        void queryClient.invalidateQueries(
          taskDetailsQueryKeys.detail(String(routeTaskId), projectIdHint)
        );
      } catch (error) {
        console.error("Failed to post timer start action:", error);
        toast.error("Unable to start timer", {
          description: error instanceof Error ? error.message : "Failed to record timer start.",
        });
      }
    },
    [task, projectId, startTimer, hasTimer, queryClient, routeTaskId, projectIdHint]
  );

  const handlePauseTimer = useCallback(
    async (taskKey: string, note: string) => {
      try {
        if (!task) return;
        const numericTimerTaskId = parsePositiveNumber(getPatchTaskStatusHeaderId(task));
        const numericProjectId = parsePositiveNumber(projectId ?? task.projectId);
        if (numericTimerTaskId == null || numericProjectId == null) {
          toast.error("Unable to pause timer", {
            description: "Invalid task or project ID.",
          });
          return;
        }

        const activeTimer = timers.find((timer) => timer.taskId === taskKey);
        const occurredAt = new Date().toISOString();
        const startTime = activeTimer?.startedAtMs
          ? new Date(activeTimer.startedAtMs).toISOString()
          : occurredAt;

        await taskDetailsApi.postTaskTimerAction({
          taskId: numericTimerTaskId,
          projectId: numericProjectId,
          action: "pause",
          note,
          occurredAt,
          startTime,
          endTime: occurredAt,
        });

        pauseTimer(taskKey);
        freshSessionClientAnchorMsRef.current = null;
        toast.info("Timer paused", { description: note });
        if (routeTaskId) {
          void queryClient.invalidateQueries(
            taskDetailsQueryKeys.detail(String(routeTaskId), projectIdHint)
          );
        }
      } catch (error) {
        console.error("Failed to post timer pause action:", error);
        toast.error("Unable to pause timer", {
          description: error instanceof Error ? error.message : "Failed to record timer pause.",
        });
      }
    },
    [task, projectId, timers, pauseTimer, queryClient, routeTaskId, projectIdHint]
  );

  const handleChangeTaskStatus = useCallback(
    async (nextStatus: AdminTaskStatus) => {
      if (!task || task.status === nextStatus) return;
      const actorUserId = Number(apiService.getUserData()?.userId ?? 0);
      if (!actorUserId) {
        toast.error("Unable to update status", { description: "You must be signed in." });
        return;
      }
      try {
        await projectTaskApi.patchTaskStatus(getPatchTaskStatusHeaderId(task), {
          status: mapAdminTaskStatusToPatchApi(nextStatus),
          actorUserId,
        });
        if (!routeTaskId) return;
        const key = taskDetailsQueryKeys.detail(String(routeTaskId), projectIdHint);
        queryClient.setQueryData<TaskDetailsQueryData | undefined>(key, (prev) =>
          prev
            ? { ...prev, task: { ...prev.task, status: nextStatus, updatedAt: new Date() } }
            : prev
        );
        // Picks up the history entry the server wrote for this change.
        void queryClient.invalidateQueries(key);
        toast.success("Task status updated");
      } catch (error) {
        console.error("Failed to patch task status:", error);
        toast.error("Unable to update status", {
          description: error instanceof Error ? error.message : "Failed to save status.",
        });
      }
    },
    [task, queryClient, routeTaskId, projectIdHint]
  );

  const handleStopTimer = useCallback(
    async (taskKey: string, note: string) => {
      try {
        if (!task) return;
        const numericTimerTaskId = parsePositiveNumber(getPatchTaskStatusHeaderId(task));
        const numericProjectId = parsePositiveNumber(projectId ?? task.projectId);
        if (numericTimerTaskId == null || numericProjectId == null) {
          toast.error("Unable to stop timer", { description: "Invalid task or project ID." });
          return;
        }

        const activeTimer = timers.find((timer) => timer.taskId === taskKey);
        const occurredAt = new Date().toISOString();
        const startTime = activeTimer?.startedAtMs
          ? new Date(activeTimer.startedAtMs).toISOString()
          : occurredAt;

        await taskDetailsApi.postTaskTimerAction({
          taskId: numericTimerTaskId,
          projectId: numericProjectId,
          action: "stop",
          note,
          occurredAt,
          startTime,
          endTime: occurredAt,
        });

        stoppedAccumulatedByTaskRef.current.set(
          taskKey,
          Math.max(0, getElapsedMs(taskKey))
        );
        removeTimer(taskKey);
        freshSessionClientAnchorMsRef.current = null;
        toast.info("Timer stopped", { description: note });
        if (routeTaskId) {
          void queryClient.invalidateQueries(
            taskDetailsQueryKeys.detail(String(routeTaskId), projectIdHint)
          );
        }
      } catch (error) {
        console.error("Failed to post timer stop action:", error);
        toast.error("Unable to stop timer", {
          description: error instanceof Error ? error.message : "Failed to record timer stop.",
        });
      }
    },
    [task, projectId, timers, removeTimer, getElapsedMs, queryClient, routeTaskId, projectIdHint]
  );

  if (!routeTaskId || detailsQuery.isLoading || !task) {
    return (
      <Page>
        <Skeleton className="h-12 w-80 max-w-full" />
        <Skeleton className="h-96 w-full rounded-lg" />
      </Page>
    );
  }

  return (
    <>
      <TaskDetailsPage
        task={task}
        projectId={projectId}
        initialHistory={history}
        initialComments={initialComments}
        initialSubtasks={initialSubtasks}
        onEditTask={handleEditTask}
        onDeleteTask={handleDeleteTask}
        onBack={() =>
          navigate(
            backOverride
              ? backOverride
              : fromDashboard
                ? "/app/admin"
                : projectId
                  ? `/app/board?project=${projectId}`
                  : baseRoute
          )
        }
        onStartTimer={handleStartTimer}
        onPauseTimer={handlePauseTimer}
        onStopTimer={handleStopTimer}
        onChangeTaskStatus={handleChangeTaskStatus}
      />

      <TaskDialog open={editDialogOpen} onOpenChange={setEditDialogOpen} taskId={task ? getPatchTaskStatusHeaderId(task) : undefined} />

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={`Delete ${task?.title ?? "this task"}?`}
        description="Its comments, files and time log are deleted too. This cannot be undone."
        confirmLabel={deleting ? "Deleting…" : "Delete task"}
        destructive
        loading={deleting}
        onConfirm={() => void confirmDeleteTask()}
      />
    </>
  );
}
