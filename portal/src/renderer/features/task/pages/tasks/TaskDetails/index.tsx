import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useLocation,
  useParams,
} from "react-router-dom";
import {
  ArrowLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  LayoutGrid,
  MoreHorizontal,
  Plus,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Task, type TaskPriority, type TaskStatus } from "@/types/task";
import {
  taskDetailsApi,
  type TaskCommentItem,
  type TaskDetailSubtaskPayload,
  type TaskTimerLogItem,
  computeTimerSyncFromLogs,
  mergeTimerSyncRespectingLocalSession,
  shouldSkipTimerRestoreForStaleLogsAfterLocalStart,
} from "@/services/task-details-service";
import { ProjectInfoPanel } from "./components/ProjectInfoPanel";
import { TaskDetailsPanel } from "./components/TaskDetailsPanel";
import { TaskInfoPanel } from "./components/TaskInfoPanel";
import { mapAdminTaskToTask } from "./mapAdminTaskToTask";
import { mapTaskCommentItemsToPanel } from "./mapTaskDetailsComments";
import { mapTaskDetailSubtasksToPanel } from "./mapTaskDetailsSubtasks";
import { safeFormatDate } from "./dateFormat";
import { cn } from "@/lib/utils";
import type { AdminTask } from "@/types/adminTask";
import { useTimerContext } from "@/context/TimerContext";
import {
  getPatchTaskStatusHeaderId,
  mapAdminTaskStatusToPatchApi,
  projectTaskApi,
} from "@/services/project-task-service";
import { apiService } from "@/services/api";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";

const TASKS_ROUTE_PREFIX = "/app/tasks";

type TasksLocationState = { task?: Task; projectId?: string };

function tasksBackPath(projectId: string | undefined): string {
  if (projectId != null && String(projectId) !== "") {
    return `${TASKS_ROUTE_PREFIX}/project/${projectId}`;
  }
  return TASKS_ROUTE_PREFIX;
}

function taskStatusLabel(status: TaskStatus): string {
  const labels: Record<TaskStatus, string> = {
    backlog: "Backlog",
    "in-progress": "In progress",
    review: "Review",
    done: "Done",
  };
  return labels[status] ?? status;
}

function priorityLabel(p: TaskPriority): string {
  return p.charAt(0).toUpperCase() + p.slice(1);
}

const statusBadgeClass: Record<TaskStatus, string> = {
  backlog: "border-transparent bg-slate-100 text-slate-800",
  "in-progress": "border-transparent bg-indigo-100 text-blue-800",
  review: "border-transparent bg-purple-100 text-purple-800",
  done: "border-transparent bg-emerald-100 text-emerald-800",
};

const priorityBadgeClass: Record<TaskPriority, string> = {
  low: "border-transparent bg-indigo-100 text-indigo-800",
  medium: "border-transparent bg-amber-100 text-amber-900",
  high: "border-transparent bg-orange-100 text-orange-900",
  urgent: "border-transparent bg-red-100 text-red-800",
};

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function TaskDetailsLoadingSkeleton() {
  return (
    <div className="h-full flex flex-col bg-gradient-to-b from-muted/40 to-background">
      <header className="border-b bg-background/90 px-3 py-2 backdrop-blur-sm">
        <div className="flex items-center gap-2 min-h-9">
          <Skeleton className="h-8 w-8 rounded-md shrink-0" />
          <Skeleton className="h-4 flex-1 max-w-md min-w-0" />
          <Skeleton className="h-6 w-14 rounded-full shrink-0 hidden sm:block" />
          <Skeleton className="h-6 w-14 rounded-full shrink-0 hidden sm:block" />
          <Skeleton className="h-8 w-8 rounded-md shrink-0" />
          <Skeleton className="h-8 w-8 rounded-md shrink-0" />
        </div>
      </header>
      <div className="flex-1 flex min-h-0 gap-px bg-border p-2 sm:p-3">
        <div className="hidden lg:flex w-72 shrink-0 flex-col gap-3 rounded-lg border bg-card p-4">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
        <div className="flex-1 min-w-0 rounded-lg border bg-card p-4 space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
        <div className="hidden lg:flex w-72 shrink-0 flex-col gap-3 rounded-lg border bg-card p-4">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    </div>
  );
}

export default function TaskDetailsPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as TasksLocationState | undefined;

  const [task, setTask] = useState<Task | null>(null);
  const [adminTask, setAdminTask] = useState<(AdminTask & { projectId?: string }) | null>(null);
  const [apiComments, setApiComments] = useState<TaskCommentItem[]>([]);
  const [apiSubtasks, setApiSubtasks] = useState<TaskDetailSubtaskPayload[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resolvedProjectId, setResolvedProjectId] = useState<string | undefined>(
    state?.projectId
  );
  const [refreshToken, setRefreshToken] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [commentsCount, setCommentsCount] = useState(0);
  const canManageTasks = useAppSelector(selectIsAdmin);
  const { timers, startTimer, pauseTimer, removeTimer, hasTimer, syncTimerState, getElapsedMs } =
    useTimerContext();
  const timersRef = useRef(timers);
  useEffect(() => {
    timersRef.current = timers;
  }, [timers]);
  const freshSessionClientAnchorMsRef = useRef<number | null>(null);
  /** Prior elapsed after Stop, so the next Start continues instead of resetting to 0. */
  const stoppedAccumulatedByTaskRef = useRef<Map<string, number>>(new Map());

  const panelComments = useMemo(
    () => mapTaskCommentItemsToPanel(apiComments),
    [apiComments]
  );

  const panelSubtasks = useMemo(
    () => mapTaskDetailSubtasksToPanel(apiSubtasks),
    [apiSubtasks]
  );

  const backPath = tasksBackPath(resolvedProjectId);
  const parsePositiveNumber = (value: unknown): number | null => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return parsed;
  };

  const refetchDetails = useCallback(() => {
    setRefreshToken((t) => t + 1);
  }, []);

  useEffect(() => {
    freshSessionClientAnchorMsRef.current = null;
  }, [taskId]);

  const restoreTimerStateFromLogs = useCallback(
    (
      taskToRestore: AdminTask & { projectId?: string },
      projectIdToRestore: string | undefined,
      logs: TaskTimerLogItem[]
    ) => {
      const taskKey = taskToRestore.id;
      const anchor = freshSessionClientAnchorMsRef.current;
      const existing = timersRef.current.find((t) => t.taskId === taskKey);
      const raw = computeTimerSyncFromLogs(logs, {
        clientAnchorMsForFreshRun: anchor,
      });

      if (shouldSkipTimerRestoreForStaleLogsAfterLocalStart(anchor, existing, raw)) {
        return;
      }

      const result = mergeTimerSyncRespectingLocalSession(taskKey, raw, existing);

      if (result.kind === "remove") {
        freshSessionClientAnchorMsRef.current = null;
        removeTimer(taskKey);
        return;
      }

      syncTimerState(taskToRestore, {
        running: result.running,
        startedAtMs: result.startedAtMs,
        accumulatedMs: result.accumulatedMs,
        projectId: projectIdToRestore,
      });
    },
    [removeTimer, syncTimerState]
  );

  useEffect(() => {
    if (!taskId) {
      navigate(TASKS_ROUTE_PREFIX, { replace: true });
      return;
    }

    let cancelled = false;
    const isInitial = refreshToken === 0;
    if (isInitial) {
      setLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setLoadError(null);

    taskDetailsApi
      .getTaskDetails(taskId)
      .then((res) => {
        if (cancelled) return;
        setAdminTask(res.task);
        const mapped = mapAdminTaskToTask(res.task);
        setTask(mapped);
        setApiComments(res.comments);
        setCommentsCount(res.comments.length);
        setApiSubtasks(res.subtasks);
        const pid = res.task.projectId ?? state?.projectId;
        setResolvedProjectId(pid != null && String(pid) !== "" ? String(pid) : undefined);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error("Failed to load task details:", error);
        const message =
          error instanceof Error ? error.message : "Failed to load task details";
        setLoadError(message);
        setAdminTask(null);
        setTask(null);
        setApiComments([]);
        setCommentsCount(0);
        setApiSubtasks([]);
        toast.error("Failed to load task details");
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setIsRefreshing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [taskId, navigate, state?.projectId, refreshToken]);

  useEffect(() => {
    const fetchTimerLog = async () => {
      if (!adminTask || !resolvedProjectId) return;
      const numericTaskId = parsePositiveNumber(getPatchTaskStatusHeaderId(adminTask));
      const numericProjectId = parsePositiveNumber(resolvedProjectId);
      if (numericTaskId == null || numericProjectId == null) return;
      try {
        const logs = await taskDetailsApi.getTaskTimerLog(numericTaskId, numericProjectId);
        restoreTimerStateFromLogs(adminTask, resolvedProjectId, logs);
      } catch (error) {
        console.error("Failed to restore timer state from logs:", error);
      }
    };
    void fetchTimerLog();
  }, [adminTask, resolvedProjectId, refreshToken, restoreTimerStateFromLogs]);

  const handleStartTimer = useCallback(
    async (note: string) => {
      if (!adminTask || !task) return;
      const numericTaskId = parsePositiveNumber(getPatchTaskStatusHeaderId(adminTask));
      const numericProjectId = parsePositiveNumber(resolvedProjectId);
      if (numericTaskId == null || numericProjectId == null) {
        toast.error("Unable to start timer", { description: "Invalid task or project ID." });
        return;
      }

      try {
        const occurredAt = new Date().toISOString();
        await taskDetailsApi.postTaskTimerAction({
          taskId: numericTaskId,
          projectId: numericProjectId,
          action: "start",
          note,
          occurredAt,
          startTime: occurredAt,
          endTime: null,
        });

        // Starting work implies the task is in progress — move status when needed.
        if (adminTask.status !== "in-progress") {
          const actorUserId = Number(apiService.getUserData()?.userId ?? 0);
          if (actorUserId > 0) {
            try {
              await projectTaskApi.patchTaskStatus(getPatchTaskStatusHeaderId(adminTask), {
                status: mapAdminTaskStatusToPatchApi("in-progress"),
                actorUserId,
              });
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

        const wasNewSession = !hasTimer(task.id);
        const seedAccumulated =
          stoppedAccumulatedByTaskRef.current.get(task.id) ?? 0;
        stoppedAccumulatedByTaskRef.current.delete(task.id);
        startTimer(adminTask, undefined, resolvedProjectId, seedAccumulated);
        freshSessionClientAnchorMsRef.current = Date.now();
        toast.success(wasNewSession ? "Timer started" : "Timer resumed", { description: note });
        refetchDetails();
      } catch (error) {
        console.error("Failed to post timer start action:", error);
        toast.error("Unable to start timer", {
          description: error instanceof Error ? error.message : "Failed to record timer start.",
        });
      }
    },
    [adminTask, task, resolvedProjectId, startTimer, hasTimer, refetchDetails]
  );

  const handlePauseTimer = useCallback(
    async (note: string) => {
      if (!adminTask || !task) return;
      const numericTaskId = parsePositiveNumber(getPatchTaskStatusHeaderId(adminTask));
      const numericProjectId = parsePositiveNumber(resolvedProjectId);
      if (numericTaskId == null || numericProjectId == null) {
        toast.error("Unable to pause timer", { description: "Invalid task or project ID." });
        return;
      }

      try {
        const activeTimer = timers.find((timer) => timer.taskId === task.id);
        const occurredAt = new Date().toISOString();
        const startTime = activeTimer?.startedAtMs
          ? new Date(activeTimer.startedAtMs).toISOString()
          : occurredAt;

        await taskDetailsApi.postTaskTimerAction({
          taskId: numericTaskId,
          projectId: numericProjectId,
          action: "pause",
          note,
          occurredAt,
          startTime,
          endTime: occurredAt,
        });
        pauseTimer(task.id);
        freshSessionClientAnchorMsRef.current = null;
        toast.info("Timer paused", { description: note });
        refetchDetails();
      } catch (error) {
        console.error("Failed to post timer pause action:", error);
        toast.error("Unable to pause timer", {
          description: error instanceof Error ? error.message : "Failed to record timer pause.",
        });
      }
    },
    [adminTask, task, resolvedProjectId, timers, pauseTimer, refetchDetails]
  );

  const handleStopTimer = useCallback(
    async (note: string) => {
      if (!adminTask || !task) return;
      const numericTaskId = parsePositiveNumber(getPatchTaskStatusHeaderId(adminTask));
      const numericProjectId = parsePositiveNumber(resolvedProjectId);
      if (numericTaskId == null || numericProjectId == null) {
        toast.error("Unable to stop timer", { description: "Invalid task or project ID." });
        return;
      }

      try {
        const activeTimer = timers.find((timer) => timer.taskId === task.id);
        const occurredAt = new Date().toISOString();
        const startTime = activeTimer?.startedAtMs
          ? new Date(activeTimer.startedAtMs).toISOString()
          : occurredAt;

        await taskDetailsApi.postTaskTimerAction({
          taskId: numericTaskId,
          projectId: numericProjectId,
          action: "stop",
          note,
          occurredAt,
          startTime,
          endTime: occurredAt,
        });
        stoppedAccumulatedByTaskRef.current.set(
          task.id,
          Math.max(0, getElapsedMs(task.id))
        );
        removeTimer(task.id);
        freshSessionClientAnchorMsRef.current = null;
        toast.info("Timer stopped", { description: note });
        refetchDetails();
      } catch (error) {
        console.error("Failed to post timer stop action:", error);
        toast.error("Unable to stop timer", {
          description: error instanceof Error ? error.message : "Failed to record timer stop.",
        });
      }
    },
    [adminTask, task, resolvedProjectId, timers, removeTimer, getElapsedMs, refetchDetails]
  );

  const handleCopyLink = useCallback(async () => {
    const url = window.location.href;
    const ok = await copyToClipboard(url);
    if (ok) toast.success("Link copied");
    else toast.error("Could not copy link");
  }, []);

  const handleCopyTaskId = useCallback(async () => {
    if (!taskId) return;
    const ok = await copyToClipboard(taskId);
    if (ok) toast.success("Task ID copied");
    else toast.error("Could not copy");
  }, [taskId]);

  const handleAddTask = useCallback(() => {
    if (resolvedProjectId != null && String(resolvedProjectId) !== "") {
      navigate(`${TASKS_ROUTE_PREFIX}/project/${resolvedProjectId}`, {
        state: { openCreateTask: true },
      });
      return;
    }
    navigate(TASKS_ROUTE_PREFIX);
    toast.message("Pick a project", {
      description: "Open a project from the list, then use Add task on the board.",
    });
  }, [navigate, resolvedProjectId]);

  if (loading || (isRefreshing && !task)) {
    return <TaskDetailsLoadingSkeleton />;
  }

  if (loadError || !task) {
    return (
      <div className="h-full flex items-center justify-center bg-gradient-to-b from-muted/40 to-background p-6">
        <div className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
          <p className="text-sm font-medium text-foreground">
            Couldn&apos;t load this task
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{loadError ?? "Task not found"}</p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button variant="outline" onClick={() => navigate(TASKS_ROUTE_PREFIX)}>
              All tasks
            </Button>
            <Button onClick={refetchDetails}>Try again</Button>
          </div>
        </div>
      </div>
    );
  }

  const dueStr = safeFormatDate(task.dueDate, "MMM d, yyyy");
  const assigneeName =
    task.assignee?.name && task.assignee.name !== "Unassigned"
      ? task.assignee.name
      : null;
  const pri = task.priority ?? "medium";
  const stat = task.status;
  const commentsCountLabel = `${commentsCount} comment${commentsCount === 1 ? "" : "s"}`;
  const activeTimer = timers.find((timer) => timer.taskId === task.id);
  const timerRunning = activeTimer?.running ?? false;
  const timerPaused = Boolean(activeTimer) && !timerRunning;
  const liveElapsedMs = activeTimer ? getElapsedMs(task.id) : 0;
  // Only add the open live segment — full liveElapsedMs already includes accumulated
  // pause legs and would double-count against task.totalTimeSpent after pause/resume.
  const openLiveMs =
    activeTimer?.running && activeTimer.startedAtMs != null
      ? Math.max(0, Date.now() - activeTimer.startedAtMs)
      : 0;
  const totalTrackedMs = Math.max(0, task.totalTimeSpent + openLiveMs);

  return (
    <TooltipProvider delayDuration={300}>
      <div className="h-full flex flex-col min-h-0 bg-gradient-to-b from-muted/35 via-background to-background">
        <header className="shrink-0 border-b bg-background/95 z-10 backdrop-blur supports-[backdrop-filter]:bg-background/80">
          <div className="flex items-center gap-1.5 sm:gap-2 min-h-10 px-2 py-1.5 sm:px-3 sm:py-2 min-w-0">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => navigate(backPath)}
                  className="h-8 w-8 shrink-0"
                  aria-label="Back"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Back to board</TooltipContent>
            </Tooltip>

            <Breadcrumb className="min-w-0 flex-1 overflow-hidden">
              <BreadcrumbList className="flex-nowrap gap-0.5 sm:gap-1 text-[11px] sm:text-xs text-muted-foreground">
                <BreadcrumbItem className="shrink-0">
                  <BreadcrumbLink asChild>
                    <Link to={TASKS_ROUTE_PREFIX} className="hover:text-foreground">
                      Tasks
                    </Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="shrink-0 [&>svg]:size-3">
                  <ChevronRight />
                </BreadcrumbSeparator>
                {resolvedProjectId ? (
                  <>
                    <BreadcrumbItem className="shrink-0">
                      <BreadcrumbLink asChild>
                        <Link to={backPath} className="hover:text-foreground">
                          Project
                        </Link>
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator className="shrink-0 [&>svg]:size-3">
                      <ChevronRight />
                    </BreadcrumbSeparator>
                  </>
                ) : null}
                <BreadcrumbItem className="min-w-0 overflow-hidden">
                  <BreadcrumbPage
                    className="truncate font-semibold text-foreground max-w-[min(42vw,11rem)] sm:max-w-[min(48vw,18rem)] md:max-w-md"
                    title={task.title}
                  >
                    {task.title}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>

            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <Badge
                variant="secondary"
                className={cn(
                  "h-4 max-w-[4.25rem] truncate px-1 text-[9px] font-medium leading-none sm:h-5 sm:max-w-none sm:px-1.5 sm:text-[10px]",
                  statusBadgeClass[stat]
                )}
                title={taskStatusLabel(stat)}
              >
                {taskStatusLabel(stat)}
              </Badge>
              <Badge
                variant="secondary"
                className={cn(
                  "h-4 px-1 text-[9px] font-medium leading-none sm:h-5 sm:px-1.5 sm:text-[10px]",
                  priorityBadgeClass[pri]
                )}
              >
                {priorityLabel(pri)}
              </Badge>
            </div>

            <p
              className="hidden xl:block text-[11px] text-muted-foreground truncate max-w-[14rem] shrink-0"
              title={[
                assigneeName && `Assigned to ${assigneeName}`,
                dueStr && `Due ${dueStr}`,
                `${panelSubtasks.length} subtask${panelSubtasks.length === 1 ? "" : "s"}`,
                commentsCountLabel,
              ]
                .filter(Boolean)
                .join(" · ")}
            >
              {[
                assigneeName && assigneeName,
                dueStr && `Due ${dueStr}`,
                `${panelSubtasks.length} sub`,
                commentsCountLabel,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>

            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              {resolvedProjectId ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" className="h-8 w-8" asChild>
                      <Link to={backPath} aria-label="Project board">
                        <LayoutGrid className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Board</TooltipContent>
                </Tooltip>
              ) : null}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={refetchDetails}
                    disabled={isRefreshing}
                    aria-label="Refresh task"
                  >
                    <RefreshCw
                      className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
                    />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Refresh</TooltipContent>
              </Tooltip>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    aria-label="More actions"
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onClick={handleCopyLink}>
                    <Copy className="h-4 w-4 mr-2" />
                    Copy page link
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleCopyTaskId}>
                    <Copy className="h-4 w-4 mr-2" />
                    Copy task ID
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex cursor-default items-center"
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Open in new tab
                    </a>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              {canManageTasks && (
                <Button
                  size="sm"
                  className="h-8 px-2 sm:px-3 bg-foreground text-background hover:bg-foreground/90"
                  onClick={handleAddTask}
                >
                  <Plus className="h-3.5 w-3.5 sm:mr-1.5" />
                  <span className="hidden sm:inline">Add task</span>
                </Button>
              )}
            </div>
          </div>
        </header>

        <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden gap-px bg-border">
          <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col lg:flex-row lg:min-h-0">
            <aside className="hidden lg:flex w-80 shrink-0 flex-col bg-card border-r border-border/80 min-h-0">
              <div className="flex-1 overflow-y-auto min-h-0">
                <ProjectInfoPanel task={task} projectId={resolvedProjectId} />
              </div>
            </aside>
            <main className="min-w-0 bg-card lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
              <TaskDetailsPanel
                task={task}
                initialComments={panelComments}
                initialSubtasks={panelSubtasks}
                canManageSubtasks={canManageTasks}
                projectId={resolvedProjectId}
                onCommentsCountChange={setCommentsCount}
              />
            </main>
            <aside className="hidden lg:flex w-80 shrink-0 flex-col bg-card border-l border-border/80 min-h-0">
              <div className="flex-1 overflow-y-auto min-h-0">
                <TaskInfoPanel
                  task={task}
                  projectId={resolvedProjectId}
                  timerRunning={timerRunning}
                  timerPaused={timerPaused}
                  liveElapsedMs={liveElapsedMs}
                  totalTrackedMs={totalTrackedMs}
                  onStartTimer={handleStartTimer}
                  onPauseTimer={handlePauseTimer}
                  onStopTimer={handleStopTimer}
                />
              </div>
            </aside>
            <div className="lg:hidden border-t border-border bg-muted/20 divide-y divide-border shrink-0">
              <div className="bg-card">
                <ProjectInfoPanel task={task} projectId={resolvedProjectId} />
              </div>
              <div className="bg-card">
                <TaskInfoPanel
                  task={task}
                  projectId={resolvedProjectId}
                  timerRunning={timerRunning}
                  timerPaused={timerPaused}
                  liveElapsedMs={liveElapsedMs}
                  totalTrackedMs={totalTrackedMs}
                  onStartTimer={handleStartTimer}
                  onPauseTimer={handlePauseTimer}
                  onStopTimer={handleStopTimer}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
