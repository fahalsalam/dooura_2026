import { useState, useMemo, useEffect, useRef } from "react";
import { useQueryClient } from "react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import type { ReactNode } from "react";
import { PanelShimmer } from "@/components/ui/content-shimmer";
import {
  UserRound,
  LayoutList,
  Kanban,
  GanttChartSquare,
  Grid3X3,
  Bell,
  ClipboardCheck,
  Target,
  Users,
  ListChecks,
  AlertTriangle,
  Layers,
  CalendarDays,
} from "lucide-react";
import { DashboardHero, HeroChip } from "./DashboardHero";
import { DashTask } from "../dashboardData";
import {
  KPICard, ProgressBar, AvatarCircle, StatusBadge,
  Panel, PanelBody, SectionHeader, DueDateBadge, DonutChart, GanttChart,
} from "./DashboardShared";
import { TeamDashboardTeamPicker, useTeamDashboardTeams } from "./TeamDashboardTeamPicker";
import { useTeamManagerDashboardCards } from "../hooks/useTeamManagerDashboardCards";
import { useTeamTasksBoard } from "../hooks/useTeamTasksBoard";
import { useWeeklyWorkloadHeatmap } from "../hooks/useWeeklyWorkloadHeatmap";
import { usePendingApprovals } from "../hooks/usePendingApprovals";
import { useTeamProgress } from "../hooks/useTeamProgress";
import { useTeamAlerts } from "../hooks/useTeamAlerts";
import { formatRelativeSubmitted } from "@/services/teamManagerDashboard";
import { projectTaskApi } from "@/services/project-task-service";
import { apiService } from "@/services/api";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function alertTone(type: string): { text: string; bg: string; dot: string } {
  const t = type.toUpperCase();
  if (t.includes("DELAY") || t.includes("OVERDUE") || t.includes("CRITICAL"))
    return {
      text: "text-rose-700 dark:text-rose-300",
      bg: "bg-rose-50 dark:bg-rose-950/40",
      dot: "bg-rose-500",
    };
  if (t.includes("BLOCK"))
    return {
      text: "text-rose-700 dark:text-rose-300",
      bg: "bg-rose-50 dark:bg-rose-950/40",
      dot: "bg-rose-500",
    };
  if (t.includes("WARN") || t.includes("DUE"))
    return {
      text: "text-amber-700 dark:text-amber-300",
      bg: "bg-amber-50 dark:bg-amber-950/40",
      dot: "bg-amber-500",
    };
  return {
    text: "text-indigo-700 dark:text-indigo-300",
    bg: "bg-indigo-50 dark:bg-indigo-950/40",
    dot: "bg-indigo-500",
  };
}

const ShimmerValue = () => (
  <div className="h-7 w-16 rounded bg-muted animate-pulse" />
);

const SectionBody = ({
  heightClass,
  toneClass,
  children,
  empty,
  loading,
  emptyMessage,
  loadingMessage,
}: {
  heightClass: string;
  toneClass: string;
  children?: ReactNode;
  empty?: boolean;
  loading?: boolean;
  emptyMessage: string;
  loadingMessage: string;
}) => {
  if (loading) {
    return (
      <div
        className={`${heightClass} overflow-hidden rounded-xl border border-dashed border-border/70 bg-muted/20 px-3 py-3`}
        role="status"
        aria-label={loadingMessage}
      >
        <PanelShimmer rows={4} />
      </div>
    );
  }
  if (empty) {
    return (
      <div
        className={`${heightClass} ${toneClass} rounded-xl border border-dashed flex items-center justify-center text-center text-xs px-4`}
      >
        {emptyMessage}
      </div>
    );
  }
  return (
    <div className={`${heightClass} overflow-y-auto overflow-x-hidden`}>
      {children}
    </div>
  );
};

const BOARD_STATUSES = ["todo", "in-progress", "paused", "review", "blocked", "delayed", "complete"] as const;

function taskAssigneeDisplay(task: DashTask): { initials: string; name: string } {
  const name = (task.assigneeName || "").trim()
    || (task.assignee && task.assignee !== "?" && !/^\d+$/.test(task.assignee)
      ? task.assignee.trim()
      : "");
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    const initials = parts.map(p => p[0]).join("").slice(0, 2).toUpperCase() || "?";
    return { initials, name };
  }
  return { initials: "?", name: "Unassigned" };
}

/** Stable key for frontend assignee filtering (id preferred, else display name). */
function taskAssigneeKey(task: DashTask): string {
  const id = (task.assignee || "").trim();
  if (id && id !== "?" && /^\d+$/.test(id)) return `id:${id}`;
  const { name } = taskAssigneeDisplay(task);
  if (name && name !== "Unassigned") return `name:${name.toLowerCase()}`;
  return "unassigned";
}

const VIEW_MODES = [
  { v: "board", label: "Board", Icon: Kanban },
  { v: "list", label: "List", Icon: LayoutList },
  { v: "gantt", label: "Gantt", Icon: GanttChartSquare },
] as const;

function openTaskDetailsPath(taskId: string | number): string | null {
  const raw = String(taskId).replace(/^TSK-/i, "").trim();
  if (!raw || raw === "?" || !/^\d+$/.test(raw)) return null;
  return `/app/task-management/${raw}`;
}

export default function TeamManagerDashboardView() {
  const navigate = useNavigate();
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const defaultTeamApplied = useRef(false);
  const {
    teams: activeTeams,
    isLoading: teamsLoading,
    isAdmin,
  } = useTeamDashboardTeams();

  useEffect(() => {
    if (teamsLoading) return;
    if (activeTeams.length === 0) {
      setSelectedTeamId(null);
      return;
    }
    // Keep selection if still valid; otherwise pick the first scoped team.
    const stillValid =
      selectedTeamId != null &&
      activeTeams.some((t) => t.teamId === selectedTeamId);
    if (stillValid) return;
    if (!defaultTeamApplied.current || selectedTeamId == null) {
      defaultTeamApplied.current = true;
    }
    setSelectedTeamId(activeTeams[0].teamId ?? null);
  }, [activeTeams, teamsLoading, selectedTeamId]);

  const { data: cards, isLoading: cardsLoading } =
    useTeamManagerDashboardCards(selectedTeamId);
  const { data: teamBoardTasksData, isLoading: tasksLoading } =
    useTeamTasksBoard(selectedTeamId);
  const { model: heatmapModel, isLoading: heatmapLoading } =
    useWeeklyWorkloadHeatmap(selectedTeamId);
  const { data: pendingApprovals = [], isLoading: pendingLoading } =
    usePendingApprovals(selectedTeamId);
  const { data: teamProgress, isLoading: teamProgressLoading } =
    useTeamProgress(selectedTeamId);
  const { data: alertsData, isLoading: alertsLoading } = useTeamAlerts(selectedTeamId);
  const alerts = alertsData ?? [];
  const teamBoardTasks = teamBoardTasksData ?? [];
  const [viewMode, setViewMode] = useState<"board" | "list" | "gantt">("list");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [decidingTaskId, setDecidingTaskId] = useState<number | null>(null);
  const queryClient = useQueryClient();

  const openTaskDetails = (taskId: string | number, projectId?: string) => {
    const path = openTaskDetailsPath(taskId);
    if (!path) return;
    const project =
      projectId && projectId !== "—" && /^\d+$/.test(projectId) ? projectId : undefined;
    navigate(path, {
      state: {
        fromDashboard: true,
        from: "/app/admin?view=team",
        projectId: project,
      },
    });
  };

  const decideApproval = async (taskId: number, status: "completed" | "re-work") => {
    const actorUserId = Number(apiService.getUserData()?.userId ?? 0);
    if (!actorUserId) {
      toast.error("You must be signed in to update this task.");
      return;
    }
    setDecidingTaskId(taskId);
    try {
      await projectTaskApi.patchTaskStatus(taskId, { status, actorUserId });
      toast.success(status === "completed" ? "Task moved to completed." : "Task moved to re-work.");
      await Promise.all([
        queryClient.invalidateQueries("team-manager-pending-approvals"),
        queryClient.invalidateQueries("team-member-assigned-tasks"),
        queryClient.invalidateQueries("team-manager-team-progress"),
        queryClient.invalidateQueries("team-manager-dashboard-cards"),
      ]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the task status.");
    } finally {
      setDecidingTaskId(null);
    }
  };

  // Reset assignee filter when the selected team changes.
  useEffect(() => {
    setAssigneeFilter("all");
  }, [selectedTeamId]);

  const selectedTeamName = useMemo(() => {
    if (selectedTeamId == null) return "your managed teams";
    return activeTeams.find((t) => t.teamId === selectedTeamId)?.name ?? "Selected team";
  }, [activeTeams, selectedTeamId]);

  const assigneeOptions = useMemo(() => {
    const map = new Map<string, { label: string; count: number }>();
    for (const task of teamBoardTasks) {
      const key = taskAssigneeKey(task);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { label: taskAssigneeDisplay(task).name, count: 1 });
      }
    }
    return [...map.entries()]
      .map(([key, { label, count }]) => ({ key, label, count }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
  }, [teamBoardTasks]);

  // Keep filter valid if the assignee disappears from the loaded task set.
  useEffect(() => {
    if (assigneeFilter === "all") return;
    if (!assigneeOptions.some((o) => o.key === assigneeFilter)) {
      setAssigneeFilter("all");
    }
  }, [assigneeFilter, assigneeOptions]);

  const filteredTasks = useMemo(() => {
    if (assigneeFilter === "all") return teamBoardTasks;
    return teamBoardTasks.filter((t) => taskAssigneeKey(t) === assigneeFilter);
  }, [teamBoardTasks, assigneeFilter]);

  const statusGroups = useMemo(() => {
    const g: Record<string, DashTask[]> = {
      todo: [], "in-progress": [], paused: [], review: [], blocked: [], delayed: [], complete: [],
    };
    filteredTasks.forEach(t => {
      if (g[t.status]) g[t.status].push(t);
    });
    return g;
  }, [filteredTasks]);

  const heatmapWeekLabel = useMemo(() => {
    const cols = heatmapModel.columns;
    if (!cols.length) return "";
    const first = cols[0].dateKey;
    const last = cols[cols.length - 1].dateKey;
    if (first === last) return first;
    return `${first} → ${last}`;
  }, [heatmapModel.columns]);

  const heatmapMaxRowTotal = useMemo(
    () => (heatmapModel.rows.length ? Math.max(...heatmapModel.rows.map((r) => r.total), 0) : 0),
    [heatmapModel.rows]
  );

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5">
      <DashboardHero
        variant="slate"
        chips={
          <>
            <HeroChip>
              <CalendarDays className="h-3.5 w-3.5" />
              {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
            </HeroChip>
            {!cardsLoading && cards ? (
              <HeroChip>
                <Users className="h-3.5 w-3.5" />
                {cards.teamMembers} member{cards.teamMembers === 1 ? "" : "s"}
              </HeroChip>
            ) : null}
          </>
        }
        title="Team overview"
        subtitle={
          <>
            Showing data for <span className="font-semibold text-white">{selectedTeamName}</span>
            {!cardsLoading && cards && cards.delayedTasks > 0 ? (
              <>
                {" "}· <span className="font-semibold text-white">{cards.delayedTasks} delayed</span> task
                {cards.delayedTasks === 1 ? "" : "s"} need action.
              </>
            ) : null}
          </>
        }
        actions={
          isAdmin ? (
            <TeamDashboardTeamPicker value={selectedTeamId} onChange={setSelectedTeamId} onHero />
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KPICard
          accent="indigo"
          icon={<Users className="h-4 w-4" />}
          label="Team Members"
          value={cardsLoading ? "" : String(cards?.teamMembers ?? 0)}
        >
          {cardsLoading ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="violet"
          icon={<ListChecks className="h-4 w-4" />}
          label="Active Tasks"
          value={cardsLoading ? "" : String(cards?.activeTasks ?? 0)}
        >
          {cardsLoading ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="rose"
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Delayed"
          value={cardsLoading ? "" : String(cards?.delayedTasks ?? 0)}
          subtext="Action needed"
        >
          {cardsLoading ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="emerald"
          icon={<Layers className="h-4 w-4" />}
          label="Total Tasks"
          value={cardsLoading ? "" : String(cards?.totalTasks ?? 0)}
        >
          {cardsLoading ? <ShimmerValue /> : null}
        </KPICard>
      </div>

      <Panel className="flex flex-col overflow-hidden p-0">
        <SectionHeader
          flush
          icon={<LayoutList className="h-4 w-4" />}
          title="Team Tasks"
          description="Board, list, and timeline for this team"
          count={filteredTasks.length}
          actions={
            <>
              <Select
                value={assigneeFilter}
                onValueChange={setAssigneeFilter}
                disabled={tasksLoading || teamBoardTasks.length === 0}
              >
                <SelectTrigger className="h-9 w-[190px] rounded-xl border-border/70 bg-background/80 text-[12px] shadow-none dark:bg-card">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <UserRound className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                    <SelectValue placeholder="All assignees" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All assignees ({teamBoardTasks.length})</SelectItem>
                  {assigneeOptions.map((opt) => (
                    <SelectItem key={opt.key} value={opt.key}>
                      {opt.label} ({opt.count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div
                className="inline-flex rounded-xl border border-border/70 bg-muted/50 p-0.5 dark:bg-muted/30"
                role="group"
                aria-label="Task view mode"
              >
                {VIEW_MODES.map(({ v, label, Icon }) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setViewMode(v)}
                    className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[11px] font-semibold transition-all ${
                      viewMode === v
                        ? "bg-white text-indigo-700 shadow-sm dark:bg-indigo-600 dark:text-white"
                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </>
          }
        />
        <PanelBody className="p-3 sm:p-4">
          <div className="h-[340px] overflow-auto">
            {tasksLoading && teamBoardTasks.length === 0 ? (
              <div className="h-full min-h-[320px] rounded-xl border border-dashed border-border/70 bg-muted/20 px-3 py-3" role="status" aria-label="Loading team tasks">
                <PanelShimmer rows={5} />
              </div>
            ) : teamBoardTasks.length === 0 ? (
              <div className="flex h-full min-h-[320px] items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/30 px-4 text-center text-xs text-muted-foreground">
                No team tasks on the board.
              </div>
            ) : filteredTasks.length === 0 ? (
              <div className="flex h-full min-h-[320px] items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/30 px-4 text-center text-xs text-muted-foreground">
                No tasks for this assignee.
              </div>
            ) : (
              <>
                {viewMode === "board" && (
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {BOARD_STATUSES.map((status) => {
                      const columnTasks = statusGroups[status] || [];
                      return (
                        <div
                          key={status}
                          className="min-w-[200px] flex-shrink-0 rounded-2xl border border-border/50 bg-slate-50/80 p-2.5 dark:bg-muted/20"
                        >
                          <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
                            <StatusBadge status={status} />
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[10px] font-bold text-slate-600 shadow-sm dark:bg-card dark:text-slate-300">
                              {columnTasks.length}
                            </span>
                          </div>
                          <div className="space-y-2">
                            {columnTasks.map((task) => {
                              const { initials, name } = taskAssigneeDisplay(task);
                              return (
                                <button
                                  key={task.id}
                                  type="button"
                                  onClick={() => openTaskDetails(task.id, task.project)}
                                  className="w-full rounded-xl border border-border/60 bg-card p-3 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                                >
                                  <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                                    {task.id}
                                  </div>
                                  <div
                                    className="mb-2.5 text-[13px] font-semibold leading-snug text-foreground"
                                    title={task.title}
                                  >
                                    {task.title.length > 36 ? `${task.title.slice(0, 36)}…` : task.title}
                                  </div>
                                  <ProgressBar value={task.progress} height={5} showLabel />
                                  <div className="mt-2.5 flex items-center justify-between gap-2">
                                    <div className="flex min-w-0 items-center gap-1.5">
                                      <AvatarCircle initials={initials} size={22} />
                                      <span className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300" title={name}>
                                        {name}
                                      </span>
                                    </div>
                                    <DueDateBadge dateStr={task.dueDate} />
                                  </div>
                                </button>
                              );
                            })}
                            {columnTasks.length === 0 && (
                              <div className="rounded-lg border border-dashed border-border/70 px-2 py-6 text-center text-[11px] text-slate-400 dark:text-slate-500">
                                Empty
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {viewMode === "list" && (
                  <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
                    <table className="w-full min-w-[720px] border-collapse text-left">
                      <thead className="sticky top-0 z-10">
                        <tr className="border-b border-indigo-100 bg-indigo-50 dark:border-indigo-900/40 dark:bg-indigo-950/55">
                          {["ID", "Task", "Assignee", "Status", "Progress", "Due"].map((label) => (
                            <th
                              key={label}
                              className="px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-indigo-800 dark:text-indigo-200"
                            >
                              {label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredTasks.map((task, index) => {
                          const { initials, name } = taskAssigneeDisplay(task);
                          return (
                            <tr
                              key={task.id}
                              role="link"
                              tabIndex={0}
                              onClick={() => openTaskDetails(task.id, task.project)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  openTaskDetails(task.id, task.project);
                                }
                              }}
                              className={`cursor-pointer border-b border-border/40 last:border-0 transition-colors hover:bg-indigo-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 dark:hover:bg-indigo-950/25 ${
                                index % 2 === 1 ? "bg-slate-50/40 dark:bg-white/[0.02]" : ""
                              }`}
                            >
                              <td className="px-3.5 py-3 align-middle">
                                <span className="inline-flex rounded-md border border-border/70 bg-muted/40 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                  {task.id}
                                </span>
                              </td>
                              <td className="max-w-[240px] px-3.5 py-3 align-middle">
                                <span className="block truncate text-[13px] font-semibold text-foreground" title={task.title}>
                                  {task.title}
                                </span>
                              </td>
                              <td className="px-3.5 py-3 align-middle">
                                <div className="flex items-center gap-2">
                                  <AvatarCircle initials={initials} size={24} />
                                  <span className="text-[12px] font-medium text-slate-700 dark:text-slate-200">
                                    {name}
                                  </span>
                                </div>
                              </td>
                              <td className="px-3.5 py-3 align-middle">
                                <StatusBadge status={task.status} />
                              </td>
                              <td className="px-3.5 py-3 align-middle">
                                <ProgressBar value={task.progress} height={6} showLabel className="w-[110px]" />
                              </td>
                              <td className="px-3.5 py-3 align-middle">
                                <DueDateBadge dateStr={task.dueDate} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {viewMode === "gantt" && (
                  <div className="overflow-hidden rounded-xl border border-border/60 bg-card p-2">
                    <GanttChart tasks={filteredTasks} />
                  </div>
                )}
              </>
            )}
          </div>
        </PanelBody>
      </Panel>

      <Panel className="flex flex-col p-0">
        <SectionHeader
          title="Weekly Workload Heatmap"
          description={
            heatmapWeekLabel
              ? `Task counts per day · ${heatmapWeekLabel}`
              : "Task counts per calendar day"
          }
          count={heatmapModel.rows.length || undefined}
          icon={<Grid3X3 className="h-4 w-4" />}
          flush
        />
        <PanelBody>
          <div className="h-[280px] overflow-auto">
            {heatmapLoading && !heatmapModel.rows.length ? (
              <div className="grid h-full min-h-[280px] grid-cols-7 content-start gap-1.5 p-2" role="status" aria-label="Loading heatmap">
                {Array.from({ length: 35 }).map((_, index) => (
                  <div key={index} className="skeleton-shimmer h-8 rounded-md" />
                ))}
              </div>
            ) : !heatmapModel.columns.length || !heatmapModel.rows.length ? (
              <div className="flex h-full min-h-[280px] items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/30 px-4 text-center text-xs text-muted-foreground">
                No heatmap data for this week.
              </div>
            ) : (
              <table className="w-full min-w-[320px] border-collapse">
                <thead className="sticky top-0 z-[1] bg-indigo-50 shadow-[0_1px_0_0_rgb(224_231_255)] dark:bg-indigo-950/55">
                  <tr>
                    <th className="px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Team member
                    </th>
                    {heatmapModel.columns.map((col) => (
                      <th
                        key={col.dateKey}
                        className="whitespace-nowrap px-1 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                      >
                        {col.headerLabel}
                      </th>
                    ))}
                    <th className="px-2 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Σ tasks
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {heatmapModel.rows.map((row) => (
                    <tr key={row.userId} className="border-b border-border/40">
                      <td className="px-2 py-1.5">
                        <div className="flex items-center gap-2">
                          <AvatarCircle initials={row.initials} size={22} />
                          <div className="text-[13px] font-semibold text-foreground">{row.userName}</div>
                        </div>
                      </td>
                      {row.cells.map((count, i) => (
                        <td key={heatmapModel.columns[i].dateKey} className="p-1 text-center">
                          <HeatCell value={count} maxValue={heatmapModel.maxCell} />
                        </td>
                      ))}
                      <td
                        className={`px-2 text-right text-[11px] font-bold ${
                          heatmapMaxRowTotal > 0 &&
                          row.total >= heatmapMaxRowTotal * 0.85 &&
                          row.total >= 5
                            ? "text-rose-600"
                            : "text-foreground"
                        }`}
                      >
                        {row.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </PanelBody>
      </Panel>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <Panel className="flex flex-col p-0">
          <SectionHeader
            title="Alerts"
            description="Risks and blockers for this team"
            count={alertsLoading ? undefined : alerts.length}
            icon={<Bell className="h-4 w-4" />}
            flush
          />
          <PanelBody>
            <SectionBody
              heightClass="h-64"
              toneClass="border-border/70 bg-muted/30 text-muted-foreground"
              loading={alertsLoading && !alerts.length}
              empty={!alerts.length}
              loadingMessage="Loading alerts…"
              emptyMessage="No alerts."
            >
              {alerts
                .map((raw) => ({
                  type: raw.alertType,
                  text: raw.title || raw.message || "—",
                  colorClass: alertTone(raw.alertType).text,
                  bgClass: alertTone(raw.alertType).bg,
                }))
                .map((a, i) => (
                  <div
                    key={i}
                    className={`mb-2 rounded-xl border border-border/40 p-2.5 text-[11px] leading-snug text-foreground ${a.bgClass}`}
                  >
                    <span className={`font-bold ${a.colorClass}`}>● {a.type}</span>
                    <div className="mt-0.5">{a.text}</div>
                  </div>
                ))}
            </SectionBody>
          </PanelBody>
        </Panel>

        <Panel className="flex flex-col p-0">
          <SectionHeader
            title="Pending Approvals"
            description="Reviews waiting on you"
            count={pendingApprovals.length}
            icon={<ClipboardCheck className="h-4 w-4" />}
            flush
          />
          <PanelBody>
            <SectionBody
              heightClass="h-64"
              toneClass="border-border/70 bg-muted/30 text-muted-foreground"
              loading={pendingLoading && pendingApprovals.length === 0}
              empty={!pendingApprovals.length}
              loadingMessage="Loading pending approvals…"
              emptyMessage="No pending approvals."
            >
              {pendingApprovals.map((a, i) => (
                <div key={a.taskId} className={`py-2.5 ${i > 0 ? "border-t border-border/50" : ""}`}>
                  <button
                    type="button"
                    onClick={() => openTaskDetails(a.taskId)}
                    className="text-left text-[12px] font-semibold text-foreground hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:hover:text-indigo-300"
                  >
                    {a.title}
                  </button>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    by {a.assigneeName} · {formatRelativeSubmitted(a.submittedAt)}
                  </div>
                  {a.reviewerUserName !== "—" ? (
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      Reviewer: {a.reviewerUserName}
                    </div>
                  ) : null}
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      disabled={!a.canApprove || decidingTaskId != null}
                      onClick={() => void decideApproval(a.taskId, "completed")}
                      className={`flex-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                        a.canApprove
                          ? "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-600 dark:text-emerald-50 dark:hover:bg-emerald-500"
                          : "cursor-not-allowed bg-muted text-muted-foreground"
                      }`}
                    >
                      {decidingTaskId === a.taskId ? "Saving…" : "Approve"}
                    </button>
                    <button
                      type="button"
                      disabled={!a.canReject || decidingTaskId != null}
                      onClick={() => void decideApproval(a.taskId, "re-work")}
                      className={`flex-1 rounded-lg border py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                        a.canReject
                          ? "border-border bg-card text-foreground hover:bg-muted dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10"
                          : "cursor-not-allowed border-border bg-muted/40 text-muted-foreground"
                      }`}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </SectionBody>
          </PanelBody>
        </Panel>

        <Panel className="flex flex-col p-0 md:col-span-2 xl:col-span-1">
          <SectionHeader
            title="Team Progress"
            description="Completion across the board"
            count={teamProgress?.totalTasks}
            icon={<Target className="h-4 w-4" />}
            flush
          />
          <PanelBody>
            <SectionBody
              heightClass="h-64"
              toneClass="border-border/70 bg-muted/30 text-muted-foreground"
              loading={teamProgressLoading && teamProgress == null}
              empty={false}
              loadingMessage="Loading team progress…"
              emptyMessage="No team progress data."
            >
              <div className="mb-3 flex min-h-[72px] items-center justify-center">
                <DonutChart
                  value={Math.round(teamProgress?.overallCompletionPct ?? 0)}
                  size={72}
                  strokeWidth={6}
                  color="#4F46E5"
                />
              </div>
              <p className="mb-3 text-center text-[11px] text-muted-foreground">
                Overall team completion
              </p>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {[
                  {
                    n: teamProgress?.inProgressTasks ?? 0,
                    l: "In Progress",
                    valueClass: "text-indigo-700 dark:text-indigo-300",
                    bg: "bg-indigo-50 dark:bg-indigo-950/50",
                  },
                  {
                    n: teamProgress?.pausedTasks ?? 0,
                    l: "Paused",
                    valueClass: "text-amber-700 dark:text-amber-300",
                    bg: "bg-amber-50 dark:bg-amber-950/45",
                  },
                  {
                    n: teamProgress?.reviewTasks ?? 0,
                    l: "In Review",
                    valueClass: "text-violet-700 dark:text-violet-300",
                    bg: "bg-violet-50 dark:bg-violet-950/50",
                  },
                  {
                    n: teamProgress?.completedTasks ?? 0,
                    l: "Complete",
                    valueClass: "text-emerald-700 dark:text-emerald-300",
                    bg: "bg-emerald-50 dark:bg-emerald-950/45",
                  },
                ].map((x) => (
                  <div key={x.l} className={`rounded-xl p-2.5 text-center ${x.bg}`}>
                    <div className={`text-base font-bold tabular-nums ${x.valueClass}`}>{x.n}</div>
                    <div className="text-[10px] text-muted-foreground">{x.l}</div>
                  </div>
                ))}
              </div>
            </SectionBody>
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}

function HeatCell({ value, maxValue }: { value: number; maxValue: number }) {
  const denom = Math.max(maxValue, 1);
  const intensity = value / denom;
  const tone =
    intensity > 0.8
      ? "bg-indigo-600 text-white"
      : intensity > 0.6
        ? "bg-indigo-500 text-white"
        : intensity > 0.4
          ? "bg-indigo-400 text-white"
          : intensity > 0.15
            ? "bg-indigo-200 text-indigo-800 dark:bg-indigo-900/70 dark:text-indigo-200"
            : "bg-muted text-muted-foreground/40";
  return (
    <div className={`mx-auto flex h-7 w-7 items-center justify-center rounded-md text-[10px] font-semibold ${tone}`}>
      {value > 0 ? value : ""}
    </div>
  );
}
