import { useMemo } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  FolderKanban,
  Hash,
  History,
  Hourglass,
  ListChecks,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Timer,
} from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { useRunningTasks } from "@/hooks/useRunningTasks";
import { cn } from "@/lib/utils";
import type { RunningTaskItem } from "@/services/runningTasksApi";
import { DASHBOARD_CARD } from "@/pages/Dashboard/dashboardTheme";
import {
  DASH_ACCENT,
  DashPanel,
  EmptyState,
  KPICard,
  Panel,
  StatusBadge,
} from "@/pages/AdminDashboard/components/DashboardShared";

/* ────────────────────────────────────────────────────────────────────────────
 * Helpers
 * ──────────────────────────────────────────────────────────────────────────── */

function htmlToText(html: string): string {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}

function formatDateLabel(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Task statuses from the API → keys understood by the shared `StatusBadge`. */
const STATUS_KEY: Record<string, string> = {
  "to-do": "todo",
  planned: "todo",
  pending: "on-hold",
  "on-review": "review",
  completed: "complete",
  overdue: "delayed",
};

const PRIORITY_KEY: Record<string, string> = { urgent: "critical" };

function isOverdue(task: RunningTaskItem): boolean {
  if (!task.dueDate) return false;
  const status = (task.status ?? "").toLowerCase();
  if (status === "completed" || status === "complete") return false;
  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  return due.getTime() < startOfToday.getTime();
}

type Row = { task: RunningTaskItem; running: boolean };

/* ────────────────────────────────────────────────────────────────────────────
 * Task card
 * ──────────────────────────────────────────────────────────────────────────── */

function TaskCard({ row, onOpen }: { row: Row; onOpen: () => void }) {
  const { task, running: isLive } = row;
  const description = htmlToText(task.description ?? "");
  const dueLabel = formatDateLabel(task.dueDate);
  const startLabel = formatDateLabel(task.startDate);
  const overdue = isOverdue(task);
  const priorityKey = (task.priority ?? "").toLowerCase();
  const statusKey = (task.status ?? "").toLowerCase();
  const tone = DASH_ACCENT[isLive ? "emerald" : "amber"];
  const StateIcon = isLive ? PlayCircle : PauseCircle;

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open task ${task.title}`}
      className={cn(
        DASHBOARD_CARD,
        "group relative flex w-full flex-col gap-3 overflow-hidden p-4 pl-5 text-left transition-all duration-200",
        "hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      )}
    >
      <span
        aria-hidden
        className={cn("absolute inset-y-0 left-0 w-1", isLive ? "bg-emerald-500" : "bg-amber-500")}
      />

      <div className="flex items-start gap-3">
        <div className={cn("relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", tone.well)}>
          <StateIcon className="h-5 w-5" />
          {isLive ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-500" />
            </span>
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">{task.title}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-muted-foreground">
            <span className="inline-flex min-w-0 items-center gap-1">
              <FolderKanban className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              <span className="truncate">{task.projectName || "No project"}</span>
            </span>
            {task.patchTaskId ? (
              <span className="inline-flex items-center gap-0.5 tabular-nums">
                <Hash className="h-3 w-3" />
                {task.patchTaskId}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          {task.status ? <StatusBadge status={STATUS_KEY[statusKey] ?? statusKey} /> : null}
          {task.priority ? <StatusBadge status={PRIORITY_KEY[priorityKey] ?? priorityKey} /> : null}
        </div>
      </div>

      {description ? (
        <p className="line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">{description}</p>
      ) : (
        <p className="text-[12px] italic text-muted-foreground/70">No description</p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border/40 pt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-muted-foreground">
          {dueLabel ? (
            <span
              className={cn(
                "inline-flex items-center gap-1",
                overdue && "font-semibold text-rose-600 dark:text-rose-400"
              )}
            >
              {overdue ? <AlertTriangle className="h-3.5 w-3.5" /> : <CalendarDays className="h-3.5 w-3.5" />}
              {overdue ? "Overdue" : "Due"} {dueLabel}
            </span>
          ) : null}
          {startLabel ? (
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="h-3.5 w-3.5" />
              Started {startLabel}
            </span>
          ) : null}
          {typeof task.estimatedHours === "number" && task.estimatedHours > 0 ? (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Hourglass className="h-3.5 w-3.5" />
              {task.estimatedHours}h estimate
            </span>
          ) : null}
          {task.action ? (
            <span className="inline-flex items-center gap-1 capitalize">
              <History className="h-3.5 w-3.5" />
              {task.action}
            </span>
          ) : null}
        </div>

        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary">
          Open task
          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Page
 * ──────────────────────────────────────────────────────────────────────────── */

export default function RunningTasks() {
  const navigate = useNavigate();
  const {
    data: apiTasks = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useRunningTasks();

  const rows = useMemo<Row[]>(() => apiTasks.map((task) => ({ task, running: task.running })), [apiTasks]);
  const running = rows.filter((r) => r.running);
  const paused = rows.filter((r) => !r.running);
  const projectCount = new Set(rows.map((r) => r.task.projectId).filter(Boolean)).size;
  const overdueCount = rows.filter((r) => isOverdue(r.task)).length;
  const initialLoading = isLoading && apiTasks.length === 0;
  const kpiValue = (n: number) => (initialLoading ? "—" : String(n));

  const renderSection = (
    title: string,
    description: string,
    icon: ReactNode,
    list: Row[]
  ) =>
    list.length === 0 ? null : (
      <DashPanel icon={icon} title={title} description={description} count={list.length}>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {list.map((row) => (
            <TaskCard key={row.task.id} row={row} onOpen={() => navigate(`/app/tasks/${row.task.id}`)} />
          ))}
        </div>
      </DashPanel>
    );

  let body: ReactNode;
  if (initialLoading) {
    body = (
      <Panel className="p-0">
        <div className="grid grid-cols-1 gap-3 p-4 lg:grid-cols-2 2xl:grid-cols-3" role="status" aria-label="Loading running tasks">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-36 w-full rounded-2xl" />
          ))}
        </div>
      </Panel>
    );
  } else if (isError) {
    body = (
      <DashPanel icon={<AlertTriangle className="h-4 w-4" />} title="Couldn’t load running tasks">
        <EmptyState
          label={error instanceof Error ? error.message : "Failed to load running tasks"}
          className="min-h-[160px]"
        />
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-[12px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:bg-indigo-950/50 dark:text-indigo-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </button>
        </div>
      </DashPanel>
    );
  } else if (rows.length === 0) {
    body = (
      <DashPanel icon={<Timer className="h-4 w-4" />} title="Running now" description="Timers you have started appear here">
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 py-12 text-center">
          <div className={cn("flex h-12 w-12 items-center justify-center rounded-2xl", DASH_ACCENT.indigo.well)}>
            <Timer className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">No timers running</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Open a task and start its timer to track time against it.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/app/tasks")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-[12px] font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <ListChecks className="h-3.5 w-3.5" />
            Go to my tasks
          </button>
        </div>
      </DashPanel>
    );
  } else {
    body = (
      <>
        {renderSection("Running now", "Timers that are tracking time right now", <PlayCircle className="h-4 w-4" />, running)}
        {renderSection("Paused", "Timers you started and paused", <PauseCircle className="h-4 w-4" />, paused)}
      </>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background text-foreground">
      <div className="min-h-0 flex-1 overflow-y-auto bg-gradient-to-b from-muted/40 to-muted/10 px-4 pb-5 pt-4 sm:px-6 lg:px-8 lg:pb-6">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <KPICard surface="dark" accent="emerald" icon={<PlayCircle />} label="Tracking" value={kpiValue(running.length)} subtext="timers live" />
            <KPICard surface="dark" accent="amber" icon={<PauseCircle />} label="Paused" value={kpiValue(paused.length)} subtext="waiting to resume" />
            <KPICard surface="dark" accent="indigo" icon={<FolderKanban />} label="Projects" value={kpiValue(projectCount)} subtext="with active timers" />
            <KPICard surface="dark" accent="rose" icon={<AlertTriangle />} label="Overdue" value={kpiValue(overdueCount)} subtext="past due date" />
          </div>

          {body}
        </div>
      </div>
    </div>
  );
}
