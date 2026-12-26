import { useState, useMemo } from "react";
import type { ReactNode } from "react";
import { PanelShimmer } from "@/components/ui/content-shimmer";
import {
  PROJECTS,
  fmtDate, TODAY, DashTask,
} from "../dashboardData";
import {
  KPICard, ProgressBar, AvatarCircle, StatusBadge,
  Panel, SectionHeader, MiniTable, TabButton, DueDateBadge,
} from "./DashboardShared";
import { useEmployeeDashboard } from "@/renderer/features/employee/dashboard/hooks/useEmployeeDashboard";
import { useEmployeeMyTasks } from "@/renderer/features/employee/dashboard/hooks/useEmployeeMyTasks";
import { useEmployeeAssignedProjects } from "@/renderer/features/employee/dashboard/hooks/useEmployeeAssignedProjects";
import { useEmployeeActivityStream } from "@/renderer/features/employee/dashboard/hooks/useEmployeeActivityStream";
import { useEmployeeTasksOnReview } from "@/renderer/features/employee/dashboard/hooks/useEmployeeTasksOnReview";
import { useEmployeeTasksOnRework } from "@/renderer/features/employee/dashboard/hooks/useEmployeeTasksOnRework";
import { useEmployeePerformance } from "@/renderer/features/employee/dashboard/hooks/useEmployeePerformance";
import { useEmployeeUpcomingMeetings } from "@/renderer/features/employee/dashboard/hooks/useEmployeeUpcomingMeetings";

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "in-progress", label: "In Progress" },
  { key: "paused", label: "Paused" },
  { key: "todo", label: "To Do" },
  { key: "review", label: "Review" },
  { key: "blocked", label: "Blocked" },
  { key: "delayed", label: "Delayed" },
  { key: "complete", label: "Complete" },
  { key: "dueIn", label: "Due In" },
] as const;

const DUE_FILTERS = [
  { key: "today", label: "Due Today" },
  { key: "tomorrow", label: "Due Tomorrow" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
] as const;

const ShimmerValue = () => (
  <div className="h-6 w-20 rounded bg-muted animate-pulse" />
);

const ShimmerLine = () => (
  <div className="h-2 w-full rounded bg-muted animate-pulse mt-2" />
);

/** Fixed-height content shell so empty/loading/data states keep the same layout. */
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

const formatActivityStreamTime = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

const initialsFromDisplayName = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

type EmployeeDashboardViewProps = {
  /** Controlled by AdminDashboard header picker (`null` = signed-in user). */
  viewUserId?: number | null;
};

export default function EmployeeDashboardView({ viewUserId = null }: EmployeeDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<string>("all");
  const [dueFilter, setDueFilter] = useState<string>("today");

  const { data, isLoading } = useEmployeeDashboard(viewUserId);
  const dashboard = data?.data;

  const { data: myTasksData, isLoading: tasksLoading } = useEmployeeMyTasks(viewUserId);
  const myTasks = useMemo(() => myTasksData ?? [], [myTasksData]);

  const { data: assignedProjectsData, isLoading: assignedProjectsLoading } =
    useEmployeeAssignedProjects(viewUserId);
  const assignedProjects = useMemo(
    () => assignedProjectsData ?? [],
    [assignedProjectsData]
  );

  const { data: activityData, isLoading: activityLoading } = useEmployeeActivityStream(viewUserId);
  const activityItems = useMemo(() => activityData ?? [], [activityData]);
  const { data: tasksOnReviewData, isLoading: tasksOnReviewLoading } =
    useEmployeeTasksOnReview(viewUserId);
  const tasksOnReview = useMemo(
    () => tasksOnReviewData ?? [],
    [tasksOnReviewData]
  );
  const { data: tasksOnReworkData, isLoading: tasksOnReworkLoading } =
    useEmployeeTasksOnRework(viewUserId);
  const tasksOnRework = useMemo(
    () => tasksOnReworkData ?? [],
    [tasksOnReworkData]
  );
  const { data: performance, isLoading: performanceLoading } =
    useEmployeePerformance(viewUserId);
  const { data: upcomingMeetingsData, isLoading: meetingsLoading } =
    useEmployeeUpcomingMeetings(viewUserId);
  const upcomingMeetings = useMemo(
    () => upcomingMeetingsData ?? [],
    [upcomingMeetingsData]
  );

  const taskCounts = useMemo(() => {
    const c: Record<string, number> = {
      all: myTasks.length,
      "in-progress": 0,
      paused: 0,
      todo: 0,
      review: 0,
      blocked: 0,
      delayed: 0,
      complete: 0,
      dueIn: 0,
    };
    myTasks.forEach((t) => {
      if (c[t.status] !== undefined) c[t.status]++;
    });
    c.dueIn = myTasks.filter((t) => {
      const diff = Math.ceil((new Date(t.dueDate).getTime() - TODAY.getTime()) / 86400000);
      return diff >= 0 && diff <= 7;
    }).length;
    return c;
  }, [myTasks]);

  const filteredTasks = useMemo(() => {
    if (activeTab === "dueIn") {
      return myTasks.filter((t) => {
        const diff = Math.ceil((new Date(t.dueDate).getTime() - TODAY.getTime()) / 86400000);
        if (dueFilter === "today") return diff === 0;
        if (dueFilter === "tomorrow") return diff === 1;
        if (dueFilter === "week") return diff >= 0 && diff <= 7;
        return diff >= 0 && diff <= 30;
      });
    }
    if (activeTab === "all") return myTasks;
    return myTasks.filter((t) => t.status === activeTab);
  }, [activeTab, dueFilter, myTasks]);

  const dueTomorrow = myTasks.filter(
    (t) => Math.ceil((new Date(t.dueDate).getTime() - TODAY.getTime()) / 86400000) === 1
  ).length;

  const weeklyFocusHours = performance?.weeklyFocusHours ?? [0, 0, 0, 0, 0, 0, 0];
  const maxWeeklyHour = Math.max(...weeklyFocusHours, 0);
  const hasPerformance = !!performance;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4">
      {/* Left Column */}
      <div className="flex flex-col gap-4">
        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <KPICard
            accent="sky"
            className="min-h-[112px]"
            label="Today's Hours"
            value={isLoading ? "" : `${dashboard?.todayHours ?? 0}h`}
            subtext="of 8h target"
          >
            {isLoading ? (
              <>
                <ShimmerValue />
                <ShimmerLine />
              </>
            ) : (
              <ProgressBar
                value={((dashboard?.todayHours ?? 0) / 8) * 100}
                height={4}
                color="#4F46E5"
              />
            )}
          </KPICard>

          <KPICard
            accent="teal"
            className="min-h-[112px]"
            label="Week Hours"
            value={isLoading ? "" : `${dashboard?.weekHours ?? 0}h`}
          >
            {isLoading && <ShimmerValue />}
          </KPICard>

          <KPICard
            accent="amber"
            className="min-h-[112px]"
            label="Active Tasks"
            value={isLoading ? "" : String(dashboard?.activeTasks ?? 0)}
          >
            {isLoading ? (
              <ShimmerValue />
            ) : (
              dueTomorrow > 0 && (
                <div className="text-[11px] font-semibold text-amber-700">
                  {dueTomorrow} due tomorrow
                </div>
              )
            )}
          </KPICard>

          <KPICard
            accent="emerald"
            className="min-h-[112px]"
            label="Completion Rate"
            value={isLoading ? "" : `${dashboard?.completionRate ?? 0}%`}
          >
            {isLoading && <ShimmerValue />}
          </KPICard>
        </div>

        {/* Task List */}
        <Panel accent="sky" className="flex flex-col">
          <SectionHeader
            title="Tasks"
            count={tasksLoading ? undefined : myTasks.length}
            actionLabel="+ New Task"
          />
          <div className="flex flex-wrap gap-1.5 mb-3">
            {STATUS_TABS.map((tab) => (
              <TabButton
                key={tab.key}
                active={activeTab === tab.key}
                label={tab.label}
                count={taskCounts[tab.key]}
                onClick={() => setActiveTab(tab.key)}
              />
            ))}
          </div>
          {activeTab === "dueIn" && (
            <div className="flex gap-1.5 mb-3">
              {DUE_FILTERS.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setDueFilter(f.key)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                    dueFilter === f.key
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-muted-foreground border-border hover:border-slate-300"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
          <SectionBody
            heightClass="h-[280px]"
            toneClass="border-indigo-200/80 bg-indigo-50/30 text-indigo-800 dark:text-indigo-300/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80"
            loading={tasksLoading}
            empty={!myTasks.length}
            loadingMessage="Loading tasks…"
            emptyMessage="No tasks returned from the server."
          >
            <MiniTable<DashTask>
              columns={[
                {
                  key: "id",
                  label: "ID",
                  render: (r) => (
                    <span className="font-mono text-[11px] text-muted-foreground">{r.id}</span>
                  ),
                },
                {
                  key: "title",
                  label: "Task",
                  render: (r) => (
                    <span className="font-medium text-[11px] text-foreground">
                      {r.title.length > 28 ? `${r.title.slice(0, 28)}…` : r.title}
                    </span>
                  ),
                },
                {
                  key: "project",
                  label: "Project",
                  render: (r) => {
                    const label =
                      r.projectName ??
                      PROJECTS.find((p) => p.id === r.project)?.name?.split("–")[0]?.trim();
                    return (
                      <span className="text-[11px] text-indigo-700 dark:text-indigo-300 font-medium">
                        {label ?? r.project}
                      </span>
                    );
                  },
                },
                {
                  key: "priority",
                  label: "Priority",
                  render: (r) => <StatusBadge status={r.priority} />,
                },
                {
                  key: "status",
                  label: "Status",
                  render: (r) => <StatusBadge status={r.status} />,
                },
                {
                  key: "progress",
                  label: "Progress",
                  align: "center",
                  render: (r) => (
                    <ProgressBar value={r.progress} showLabel className="w-20" />
                  ),
                },
                {
                  key: "dueDate",
                  label: "Due",
                  render: (r) => <DueDateBadge dateStr={r.dueDate} />,
                },
                {
                  key: "hours",
                  label: "Hrs",
                  align: "right",
                  render: (r) => (
                    <span className="tabular-nums text-[11px]">
                      {r.hours}/{r.estimated}h
                    </span>
                  ),
                },
              ]}
              rows={filteredTasks}
            />
          </SectionBody>
        </Panel>

        {/* Assigned Projects */}
        <Panel accent="teal" className="flex flex-col">
          <SectionHeader
            title="Assigned Projects"
            count={assignedProjectsLoading ? undefined : assignedProjects.length}
          />
          <SectionBody
            heightClass="h-[220px]"
            toneClass="border-indigo-200/80 bg-indigo-50/30 text-indigo-800 dark:text-indigo-300/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80"
            loading={assignedProjectsLoading}
            empty={!assignedProjects.length}
            loadingMessage="Loading projects…"
            emptyMessage="No assigned projects returned from the server."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {assignedProjects.map((p) => (
                <div
                  key={p.id}
                  className="border border-indigo-100 rounded-xl p-3 bg-card"
                >
                  <div className="text-[11px] text-indigo-600/80 mb-1">#{p.id}</div>
                  <div className="text-[11px] font-semibold text-foreground mb-1 line-clamp-2">
                    {p.projectName}
                  </div>
                  <div className="text-[10px] text-muted-foreground mb-2">
                    {p.completedTaskCount}/{p.assignedTaskCount} tasks done
                  </div>
                  <ProgressBar value={p.progress} showLabel height={3} color="#4F46E5" />
                  <div className="flex flex-wrap items-center gap-1.5 justify-between mt-2">
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge status={p.status} />
                      <StatusBadge status={p.priority} />
                    </div>
                    <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                      Due {fmtDate(p.dueDate)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </SectionBody>
        </Panel>

        {/* Activity Stream — getEmployeeActivityStream?userId= */}
        <Panel accent="slate" className="flex flex-col">
          <SectionHeader
            title="Activity Stream"
            count={activityLoading ? undefined : activityItems.length}
          />
          <SectionBody
            heightClass="h-80"
            toneClass="border-border bg-muted/40 text-muted-foreground"
            loading={activityLoading}
            empty={!activityItems.length}
            loadingMessage="Loading activity…"
            emptyMessage="No activity returned from the server."
          >
            <div className="h-full border border-border rounded-xl bg-card">
              {activityItems.map((a, i) => (
                <div
                  key={a.id}
                  className={`flex gap-2 py-2.5 px-3 ${
                    i < activityItems.length - 1 ? "border-b border-slate-100" : ""
                  }`}
                >
                  <AvatarCircle
                    initials={initialsFromDisplayName(a.actorUserName)}
                    size={22}
                    colorClass="bg-indigo-100 text-indigo-700 dark:text-indigo-300"
                  />
                  <div className="flex-1 min-w-0 text-[11px] text-muted-foreground">
                    <div className="leading-snug">
                      <span className="font-semibold text-foreground">{a.actorUserName}</span>{" "}
                      <span className="text-foreground">{a.title}</span>
                      {a.taskTitle ? (
                        <>
                          {" "}
                          <span className="text-indigo-700 dark:text-indigo-300 font-medium break-words">
                            {a.taskTitle}
                          </span>
                        </>
                      ) : null}
                    </div>
                    {a.summary ? (
                      <div className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2 break-words">
                        {a.summary}
                      </div>
                    ) : null}
                  </div>
                  <span className="text-[11px] text-muted-foreground whitespace-nowrap flex-shrink-0 self-start">
                    {formatActivityStreamTime(a.occurredAt)}
                  </span>
                </div>
              ))}
            </div>
          </SectionBody>
        </Panel>
      </div>

      {/* Right Column */}
      <div className="flex flex-col gap-4">
        {/* Upcoming Meetings — getTaskMeetings / reports/meetings */}
        <Panel accent="sky" className="flex flex-col">
          <SectionHeader
            title="Upcoming Meetings"
            count={meetingsLoading ? undefined : upcomingMeetings.length}
          />
          <SectionBody
            heightClass="h-72"
            toneClass="border-indigo-200/80 bg-indigo-50/30 text-indigo-800 dark:text-indigo-300/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80"
            loading={meetingsLoading}
            empty={!upcomingMeetings.length}
            loadingMessage="Loading meetings…"
            emptyMessage="No upcoming meetings."
          >
            <div className="space-y-2 pr-1">
              {upcomingMeetings.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-2.5"
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div className="text-[11px] font-semibold text-foreground leading-snug">
                      {m.title}
                    </div>
                    {m.meetingUrl ? (
                      <a
                        href={m.meetingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
                      >
                        Join
                      </a>
                    ) : null}
                  </div>
                  <div className="text-[10px] text-indigo-700 dark:text-indigo-300 font-medium mb-1.5 truncate">
                    {m.projectName}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-[10px] text-muted-foreground">
                      {fmtDate(m.meetingDate)}
                      {m.meetingTime ? ` · ${m.meetingTime}` : ""}
                    </span>
                    {m.participantCount > 0 ? (
                      <span className="text-[10px] text-muted-foreground">
                        {m.participantCount} people
                      </span>
                    ) : null}
                  </div>
                  {m.notes ? (
                    <p className="mt-1.5 line-clamp-2 text-[10px] text-muted-foreground">
                      {m.notes}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </SectionBody>
        </Panel>

        {/* Performance — getEmployeePerformance */}
        <Panel accent="emerald" className="flex flex-col">
          <SectionHeader title="Performance" />
          <p className="text-[10px] text-muted-foreground mb-3">This week · last 30 days</p>
          <SectionBody
            heightClass="h-[260px]"
            toneClass="border-emerald-200 bg-emerald-50/40 text-emerald-800/70"
            loading={performanceLoading && !hasPerformance}
            empty={!performanceLoading && !hasPerformance}
            loadingMessage="Loading performance…"
            emptyMessage="No performance data returned from the server."
          >
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-muted-foreground">Utilization vs target</span>
                  <span className="font-bold text-foreground">
                    {Math.round(performance?.utilizationPct ?? 0)}%
                  </span>
                </div>
                <ProgressBar
                  value={performance?.utilizationPct ?? 0}
                  height={5}
                  color="#10b981"
                />
                <div className="text-[9px] text-muted-foreground mt-1">
                  {(performance?.totalWeekFocusHours ?? 0).toLocaleString("en", {
                    maximumFractionDigits: 1,
                  })}
                  h of {performance?.weeklyTargetHours ?? 48}h this week
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-2 text-center">
                  <div className="text-[10px] text-emerald-700/80 uppercase tracking-wide">
                    Completed
                  </div>
                  <div className="text-lg font-bold text-foreground">
                    {performance?.tasksCompleted ?? 0}
                  </div>
                  <div className="text-[9px] text-muted-foreground">last 30 days</div>
                </div>
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-2 text-center">
                  <div className="text-[10px] text-indigo-700 dark:text-indigo-300/80 uppercase tracking-wide">
                    Avg cycle
                  </div>
                  <div className="text-lg font-bold text-foreground">
                    {(performance?.avgCycleTimeDays ?? 0).toLocaleString("en", {
                      maximumFractionDigits: 1,
                    })}
                  </div>
                  <div className="text-[9px] text-muted-foreground">days / task</div>
                </div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground mb-1.5">Focus hours (Mon–Sun)</div>
                <div className="flex items-end justify-between gap-0.5 h-16 mb-1">
                  {weeklyFocusHours.map((h, idx) => {
                    const pct = maxWeeklyHour > 0 ? (h / maxWeeklyHour) * 100 : 0;
                    return (
                      <div
                        key={idx}
                        className="flex-1 flex justify-center items-end h-full min-w-0"
                      >
                        <div
                          className="w-[72%] max-w-3.5 rounded-t bg-indigo-500/85"
                          style={{ height: `${Math.max(pct, h > 0 ? 12 : 4)}%` }}
                          title={`${h.toLocaleString("en", { maximumFractionDigits: 1 })}h`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[9px] text-muted-foreground">
                  {["M", "T", "W", "T", "F", "S", "S"].map((d, idx) => (
                    <span key={`day-${idx}`} className="flex-1 text-center tabular-nums">
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </SectionBody>
        </Panel>

        <Panel accent="sky" className="flex flex-col">
          <SectionHeader
            title="Tasks on review"
            count={tasksOnReviewLoading ? undefined : tasksOnReview.length}
          />
          <SectionBody
            heightClass="h-72"
            toneClass="border-indigo-200/80 bg-indigo-50/30 text-indigo-800 dark:text-indigo-300/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80"
            loading={tasksOnReviewLoading}
            empty={!tasksOnReview.length}
            loadingMessage="Loading review tasks…"
            emptyMessage="No tasks on review returned from the server."
          >
            <div className="space-y-2 pr-1">
              {tasksOnReview.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-2.5"
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] text-muted-foreground">{t.id}</span>
                    <StatusBadge status={t.priority} />
                  </div>
                  <div className="text-[11px] font-semibold text-foreground leading-snug mb-1">
                    {t.title}
                  </div>
                  <div className="text-[10px] text-indigo-700 dark:text-indigo-300 font-medium mb-1.5">{t.project}</div>
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <DueDateBadge dateStr={t.dueDate} />
                    <span className="text-[10px] text-muted-foreground">
                      {t.waitingDays === 0
                        ? "Submitted today"
                        : `${t.waitingDays}d in review`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </SectionBody>
        </Panel>

        <Panel accent="amber" className="flex flex-col">
          <SectionHeader
            title="Tasks on rework"
            count={tasksOnReworkLoading ? undefined : tasksOnRework.length}
          />
          <SectionBody
            heightClass="h-72"
            toneClass="border-amber-200 bg-amber-50/40 text-amber-800/70"
            loading={tasksOnReworkLoading}
            empty={!tasksOnRework.length}
            loadingMessage="Loading rework tasks…"
            emptyMessage="No tasks on rework returned from the server."
          >
            <div className="space-y-2 pr-1">
              {tasksOnRework.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-2.5"
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] text-muted-foreground">{t.id}</span>
                    <StatusBadge status={t.priority} />
                  </div>
                  <div className="text-[11px] font-semibold text-foreground leading-snug mb-1">
                    {t.title}
                  </div>
                  <div className="text-[10px] text-indigo-700 dark:text-indigo-300 font-medium mb-1.5">{t.project}</div>
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <DueDateBadge dateStr={t.dueDate} />
                    <span className="text-[10px] text-muted-foreground">
                      {t.waitingDays === 0
                        ? "Flagged today"
                        : `${t.waitingDays}d in rework`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </SectionBody>
        </Panel>
      </div>
    </div>
  );
}
