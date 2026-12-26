import { useState, useMemo } from "react";
import { AlertTriangle, ArrowLeft, CalendarDays, CheckCircle2, Clock3, FolderKanban, ListChecks, Receipt, Wallet } from "lucide-react";
import { useCurrency } from "@/lib/currency";
import { fmtDate, Project } from "../dashboardData";
import {
  KPICard, ProgressBar, AvatarCircle, StatusBadge,
  Panel, DashPanel, EmptyState, MiniTable, DueDateBadge, SimpleBarChart,
} from "./DashboardShared";
import { DashboardHero, HeroChip } from "./DashboardHero";
import { useProjectManagerDashboardCards } from "../hooks/useProjectManagerDashboardCards";
import { useProjectPortfolio } from "../hooks/useProjectPortfolio";
import {
  useProjectDetailSummary,
  useProjectDetailTasks,
  useProjectDetailStatusSummary,
  useProjectDetailBudgetChart,
  useTaskWorkSessions,
} from "../hooks/useProjectDetail";
import type { PmDetailTask } from "@/services/projectManagerDetail";

const ShimmerValue = () => <div className="h-7 w-24 rounded bg-muted animate-pulse" />;
const ShimmerLine = () => <div className="h-2 w-full rounded bg-muted animate-pulse mt-2" />;

const EmptyRow = ({ label }: { label: string }) => (
  <EmptyState label={label} loading={label.startsWith("Loading")} />
);

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

/** Due-badge styling driven by the SP's DaysLeft (not the mock TODAY constant). */
function dueInfoFromDays(daysLeft: number) {
  if (daysLeft < 0) return { label: `${Math.abs(daysLeft)}d overdue`, colorClass: "text-red-500", bgClass: "bg-red-50 border-red-200" };
  if (daysLeft === 0) return { label: "Due today", colorClass: "text-red-500", bgClass: "bg-red-50 border-red-200" };
  if (daysLeft === 1) return { label: "Due tomorrow", colorClass: "text-orange-500", bgClass: "bg-orange-50 border-orange-200" };
  if (daysLeft <= 7) return { label: `${daysLeft}d left`, colorClass: "text-yellow-600", bgClass: "bg-yellow-50 border-yellow-200" };
  return { label: `${daysLeft}d left`, colorClass: "text-muted-foreground", bgClass: "bg-transparent border-transparent" };
}

function projectHead(name: string): string {
  return name.includes("–") ? name.split("–")[0].trim() || name : name;
}

export default function ProjectManagerDashboardView() {
  const { code: currency, format } = useCurrency();
  const short = (n: number) => format(n, { compact: true });
  const { data: cards, isLoading: cardsLoading } = useProjectManagerDashboardCards();
  const { data: portfolioData, isLoading: portfolioLoading } = useProjectPortfolio();
  const portfolioProjects = useMemo(() => portfolioData ?? [], [portfolioData]);

  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedTask, setSelectedTask] = useState<PmDetailTask | null>(null);

  const selectedProjectId = selectedProject ? Number(selectedProject.id) || null : null;
  const selectedTaskId = selectedTask ? selectedTask.taskId : null;

  // Drill-down data (hooks are id-gated: disabled/idle until a project/task is picked).
  const { data: detailSummary, isLoading: summaryLoading } = useProjectDetailSummary(selectedProjectId);
  const { data: detailTasksData, isLoading: tasksLoading } = useProjectDetailTasks(selectedProjectId);
  const { data: statusSummary } = useProjectDetailStatusSummary(selectedProjectId);
  const { data: budgetChartData } = useProjectDetailBudgetChart(selectedProjectId);
  const { data: sessionsData, isLoading: sessionsLoading } = useTaskWorkSessions(selectedTaskId, selectedProjectId);

  const detailTasks = detailTasksData ?? [];
  const sessions = sessionsData ?? [];

  const labourBurnDisplayPct = (p: Project) =>
    p.portfolioLabourBurnPct ??
    Math.round((p.labourActual / Math.max(p.labourBudget, 1)) * 100);

  // ── Level 3: Task Detail ─────────────────────────────────────────────
  if (selectedTask) {
    const due = dueInfoFromDays(selectedTask.daysLeft);
    const loggedHours = sessions.reduce((a, s) => a + s.hours, 0);
    const backTitle = detailSummary ? projectHead(detailSummary.projectName) : selectedProject ? projectHead(selectedProject.name) : "project";

    return (
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5">
        <button
          type="button"
          onClick={() => setSelectedTask(null)}
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-border/60 bg-card px-3 py-1.5 text-[12px] font-semibold text-foreground shadow-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {backTitle}
        </button>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4 items-start">
          <div className="flex flex-col gap-4 min-w-0">
            <Panel>
              <div className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <div className="text-[12px] font-mono text-muted-foreground">TASK-{selectedTask.taskId}</div>
                  <h2 className="text-lg font-bold text-foreground my-1 leading-snug">{selectedTask.title}</h2>
                  <div className="flex gap-2 flex-wrap">
                    <StatusBadge status={selectedTask.status} />
                    <StatusBadge status={selectedTask.priority} />
                  </div>
                </div>
                {selectedTask.dueDate ? (
                  <div className={`px-3 py-2 rounded-xl border text-center shrink-0 ${due.bgClass}`}>
                    <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">Due</div>
                    <div className={`text-[13px] font-bold ${due.colorClass}`}>{fmtDate(selectedTask.dueDate)}</div>
                    <div className={`text-[12px] font-semibold ${due.colorClass}`}>{due.label}</div>
                  </div>
                ) : null}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                {[
                  { l: "Assignee", v: selectedTask.assigneeName || "Unassigned" },
                  { l: "Priority", v: selectedTask.priority.charAt(0).toUpperCase() + selectedTask.priority.slice(1) },
                  { l: "Progress", v: `${selectedTask.progressPct}%` },
                  { l: "Hours Logged", v: `${loggedHours.toLocaleString("en", { maximumFractionDigits: 1 })}h` },
                ].map(x => (
                  <div key={x.l} className="text-center p-3 rounded-xl border border-border bg-muted/40">
                    <div className="text-[13px] font-bold text-foreground truncate" title={x.v}>{x.v}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">{x.l}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3"><ProgressBar value={selectedTask.progressPct} height={8} showLabel /></div>
            </Panel>

            <DashPanel icon={<Clock3 className="h-4 w-4" />} title="Time logs" description="Work sessions logged on this task" count={sessions.length}>
              {sessionsLoading && !sessions.length ? (
                <EmptyRow label="Loading time logs…" />
              ) : sessions.length === 0 ? (
                <EmptyRow label="No time logged on this task yet." />
              ) : (
                <MiniTable
                  columns={[
                    { key: "date", label: "Date" },
                    { key: "hours", label: "Hours", align: "right" },
                    { key: "desc", label: "Description" },
                    { key: "who", label: "Logged by" },
                  ]}
                  rows={sessions.map((s) => ({
                    date: s.date,
                    hours: `${s.hours.toLocaleString("en", { maximumFractionDigits: 2 })}h`,
                    desc: s.note || "—",
                    who: s.userName,
                  })) as unknown as Record<string, unknown>[]}
                />
              )}
            </DashPanel>
          </div>

          <Panel className="h-fit">
            <div className="text-[12px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">Assignee</div>
            <div className="flex items-center gap-3">
              <AvatarCircle
                initials={initials(selectedTask.assigneeName)}
                size={40}
                colorClass="bg-indigo-100 text-indigo-700 dark:text-indigo-300"
              />
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-foreground truncate">
                  {selectedTask.assigneeName || "Unassigned"}
                </div>
                <div className="text-[12px] text-muted-foreground">{detailSummary?.team ?? ""}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="rounded-xl border border-border bg-muted/40 p-2.5 text-center">
                <div className="text-[13px] font-bold text-foreground">
                  {loggedHours.toLocaleString("en", { maximumFractionDigits: 1 })}h
                </div>
                <div className="text-[11px] text-muted-foreground">Logged</div>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-2.5 text-center">
                <div className="text-[13px] font-bold text-foreground">{sessions.length}</div>
                <div className="text-[11px] text-muted-foreground">Sessions</div>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    );
  }

  // ── Level 2: Project Detail ──────────────────────────────────────────
  if (selectedProject) {
    const s = detailSummary;
    const burnPct = s ? s.labourBurnPct : labourBurnDisplayPct(selectedProject);
    const due = dueInfoFromDays(s?.daysLeft ?? 0);

    const summaryTiles = [
      { l: "Budget", v: short(s?.budget ?? selectedProject.budget) },
      { l: "Spent", v: short(s?.spent ?? selectedProject.spent) },
      { l: "Labour Budget", v: short(s?.labourBudget ?? selectedProject.labourBudget) },
      { l: "Labour Actual", v: short(s?.labourActual ?? selectedProject.labourActual) },
    ];

    const chartRows = budgetChartData ?? [];
    const amountOf = (k: string) => chartRows.find((r) => r.metricKey === k)?.amount ?? 0;
    const budgetAmt = amountOf("budget");
    const spentAmt = amountOf("spent");
    const labBudAmt = amountOf("labourBudget");
    const labActAmt = amountOf("labourActual");
    const barChartData = chartRows.length
      ? chartRows.map((r) => {
          let color = "#4F46E5";
          if (r.metricKey === "spent") color = budgetAmt > 0 && r.amount / budgetAmt > 0.85 ? "#ef4444" : "#22c55e";
          else if (r.metricKey === "labourBudget") color = "#a855f7";
          else if (r.metricKey === "labourActual") color = labBudAmt > 0 && r.amount / labBudAmt > 0.85 ? "#ef4444" : "#f97316";
          return { label: r.metricLabel.replace("Labour ", "Lab "), value: Math.max(0, Math.round(r.amount / 1000)), color };
        })
      : [
          { label: "Budget", value: Math.round(budgetAmt / 1000), color: "#4F46E5" },
          { label: "Spent", value: Math.round(spentAmt / 1000), color: "#22c55e" },
          { label: "Lab B", value: Math.round(labBudAmt / 1000), color: "#a855f7" },
          { label: "Lab A", value: Math.round(labActAmt / 1000), color: "#f97316" },
        ];

    const statusRows: Array<{ key: string; label: string; count: number }> = statusSummary
      ? [
          { key: "in-progress", label: "in-progress", count: statusSummary.inProgress },
          { key: "review", label: "review", count: statusSummary.review },
          { key: "paused", label: "paused", count: statusSummary.paused },
          { key: "todo", label: "todo", count: statusSummary.todo },
          { key: "complete", label: "complete", count: statusSummary.completed },
          { key: "__other", label: "other", count: statusSummary.other },
        ].filter((r) => r.count > 0)
      : [];

    return (
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5">
        <button
          type="button"
          onClick={() => setSelectedProject(null)}
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-border/60 bg-card px-3 py-1.5 text-[12px] font-semibold text-foreground shadow-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Projects
        </button>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4 items-start">
          <div className="flex flex-col gap-4 min-w-0">
            <Panel>
              <div className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <div className="text-[12px] font-mono text-muted-foreground">{selectedProject.id}</div>
                  <h2 className="text-lg font-bold text-foreground my-1 leading-snug">
                    {s?.projectName ?? selectedProject.name}
                  </h2>
                  <p className="text-[13px] text-muted-foreground">
                    {s?.clientName || s?.team || selectedProject.team}
                  </p>
                  <div className="flex gap-2 mt-2 flex-wrap">
                    <StatusBadge status={s?.status ?? selectedProject.status} />
                    <StatusBadge
                      status={
                        (s?.risk ?? selectedProject.risk) === "high"
                          ? "critical"
                          : (s?.risk ?? selectedProject.risk)
                      }
                    />
                  </div>
                </div>
                {s?.dueDate ? (
                  <div className={`px-3 py-2 rounded-xl border text-center shrink-0 ${due.bgClass}`}>
                    <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">Due</div>
                    <div className={`text-[13px] font-bold ${due.colorClass}`}>{fmtDate(s.dueDate)}</div>
                    <div className={`text-[12px] font-semibold ${due.colorClass}`}>{due.label}</div>
                  </div>
                ) : null}
              </div>
              {summaryLoading && !s ? (
                <ShimmerLine />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                  {summaryTiles.map(x => (
                    <div
                      key={x.l}
                      className="text-center p-3 rounded-xl border border-border bg-muted/40"
                    >
                      <div className="text-[13px] font-bold text-foreground">{x.v}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{x.l}</div>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-3 space-y-2.5">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[12px] text-muted-foreground">Overall Progress</span>
                    <span className="text-[13px] font-bold text-foreground">
                      {s?.overallProgressPct ?? selectedProject.progress}%
                    </span>
                  </div>
                  <ProgressBar value={s?.overallProgressPct ?? selectedProject.progress} height={6} />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[12px] text-muted-foreground">Labour Burn</span>
                    <span className="text-[13px] font-bold text-foreground">{burnPct}%</span>
                  </div>
                  <ProgressBar value={burnPct} height={6} color={burnPct > 85 ? "#ef4444" : "#059669"} />
                </div>
              </div>
            </Panel>

            <DashPanel icon={<ListChecks className="h-4 w-4" />} title="Tasks" description="Click a task to see its time logs" count={detailTasks.length}>
              {tasksLoading && !detailTasks.length ? (
                <EmptyRow label="Loading tasks…" />
              ) : detailTasks.length === 0 ? (
                <EmptyRow label="No tasks on this project yet." />
              ) : (
                <MiniTable
                  columns={[
                    {
                      key: "id",
                      label: "ID",
                      render: r => (
                        <span className="font-mono text-[13px] text-muted-foreground">
                          {String(r.taskId ?? "")}
                        </span>
                      ),
                    },
                    {
                      key: "title",
                      label: "Title",
                      render: r => (
                        <span className="text-[13px] font-medium text-foreground">
                          {String(r.title).length > 36
                            ? `${String(r.title).slice(0, 36)}…`
                            : String(r.title)}
                        </span>
                      ),
                    },
                    {
                      key: "assigneeName",
                      label: "Assignee",
                      render: r => (
                        <div className="flex items-center gap-1.5">
                          <AvatarCircle initials={initials(String(r.assigneeName ?? ""))} size={20} />
                          <span className="text-[13px] text-foreground">
                            {String(r.assigneeName ?? "—")}
                          </span>
                        </div>
                      ),
                    },
                    {
                      key: "priority",
                      label: "Priority",
                      render: r => <StatusBadge status={String(r.priority)} />,
                    },
                    {
                      key: "status",
                      label: "Status",
                      render: r => <StatusBadge status={String(r.status)} />,
                    },
                    {
                      key: "progressPct",
                      label: "Progress",
                      render: r => (
                        <ProgressBar value={Number(r.progressPct)} showLabel className="w-20" />
                      ),
                    },
                    {
                      key: "dueDate",
                      label: "Due",
                      render: r =>
                        r.dueDate ? (
                          <DueDateBadge dateStr={String(r.dueDate)} />
                        ) : (
                          <span className="text-[12px] text-muted-foreground">—</span>
                        ),
                    },
                  ]}
                  rows={detailTasks as unknown as Record<string, unknown>[]}
                  onRowClick={(r) => setSelectedTask(r as unknown as PmDetailTask)}
                />
              )}
            </DashPanel>
          </div>

          <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5">
            <DashPanel icon={<Wallet className="h-4 w-4" />} title="Budget vs labour" description={`In thousands${currency ? ` of ${currency}` : ""}`}>
              <SimpleBarChart data={barChartData} height={120} />
            </DashPanel>
            <DashPanel icon={<CheckCircle2 className="h-4 w-4" />} title="Task summary" description="Tasks by status">
              {statusRows.length === 0 ? (
                <p className="text-[13px] text-muted-foreground py-2">No tasks to summarise.</p>
              ) : (
                statusRows.map(row => (
                  <div
                    key={row.key}
                    className="flex justify-between items-center py-2.5 border-b border-slate-100 last:border-0"
                  >
                    {row.key === "__other" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide bg-muted text-muted-foreground">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                        Other
                      </span>
                    ) : (
                      <StatusBadge status={row.label} />
                    )}
                    <span className="text-[13px] font-bold text-foreground tabular-nums">{row.count}</span>
                  </div>
                ))
              )}
            </DashPanel>
          </div>
        </div>
      </div>
    );
  }

  // ── Level 1: Project List ────────────────────────────────────────────
  const totalBudget = cards?.totalBudget ?? 0;
  const totalSpent = cards?.totalSpent ?? 0;
  const spentPct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

  const atRisk = cards?.delayedOrAtRisk ?? 0;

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
                <FolderKanban className="h-3.5 w-3.5" />
                {cards.totalProjects} project{cards.totalProjects === 1 ? "" : "s"}
              </HeroChip>
            ) : null}
          </>
        }
        title="Project portfolio"
        subtitle={
          !cardsLoading && cards ? (
            atRisk > 0 ? (
              <>
                <span className="font-semibold text-white">{atRisk}</span> project{atRisk === 1 ? " is" : "s are"}{" "}
                delayed or at risk and need your attention.
              </>
            ) : (
              "Every project is on track. Pick one below to drill into its tasks and time logs."
            )
          ) : (
            "Budgets, burn and delivery status across every project."
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KPICard
          accent="indigo"
          icon={<FolderKanban />}
          label="Total Projects"
          value={cardsLoading ? "" : String(cards?.totalProjects ?? 0)}
        >
          {cardsLoading ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="emerald"
          icon={<Wallet />}
          label="Total Budget"
          value={cardsLoading ? "" : short(totalBudget)}
        >
          {cardsLoading ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="amber"
          icon={<Receipt />}
          label="Total Spent"
          value={cardsLoading ? "" : short(totalSpent)}
        >
          {cardsLoading ? <ShimmerValue /> : <ProgressBar value={spentPct} height={4} showLabel color="#f59e0b" />}
        </KPICard>
        <KPICard
          accent="rose"
          icon={<AlertTriangle />}
          label="Delayed / At-Risk"
          value={cardsLoading ? "" : String(cards?.delayedOrAtRisk ?? 0)}
        >
          {cardsLoading ? <ShimmerValue /> : null}
        </KPICard>
      </div>

      <DashPanel
        icon={<FolderKanban className="h-4 w-4" />}
        title="Project portfolio"
        description="Click a project row to drill down"
        count={portfolioLoading ? undefined : portfolioProjects.length}
      >        {portfolioLoading ? (
          <EmptyRow label="Loading portfolio…" />
        ) : !portfolioProjects.length ? (
          <EmptyRow label="No projects returned from the server." />
        ) : (
          <>
            <MiniTable
              columns={[
                {
                  key: "id",
                  label: "ID",
                  render: r => (
                    <span className="font-mono text-[13px] text-muted-foreground">{String(r.id ?? "")}</span>
                  ),
                },
                {
                  key: "name",
                  label: "Project",
                  render: r => {
                    const name = String(r.name ?? "");
                    return (
                      <div>
                        <div className="text-[13px] font-semibold text-foreground">{projectHead(name)}</div>
                        <div className="text-[12px] text-muted-foreground">{String(r.client ?? "")}</div>
                      </div>
                    );
                  },
                },
                {
                  key: "team",
                  label: "Team",
                  render: r => <span className="text-[13px] text-foreground">{String(r.team ?? "")}</span>,
                },
                {
                  key: "status",
                  label: "Status",
                  render: r => <StatusBadge status={String(r.status)} />,
                },
                {
                  key: "progress",
                  label: "Progress",
                  render: r => <ProgressBar value={Number(r.progress)} showLabel className="w-20" />,
                },
                {
                  key: "budget",
                  label: "Budget",
                  align: "right",
                  render: r => (
                    <span className="tabular-nums text-[13px] text-foreground">
                      {short(Number(r.budget))}
                    </span>
                  ),
                },
                {
                  key: "labour",
                  label: "Labour Burn",
                  render: (r) => {
                    const row = r as unknown as Project;
                    const pct = labourBurnDisplayPct(row);
                    return (
                      <ProgressBar
                        value={pct}
                        height={4}
                        showLabel
                        className="w-20"
                        color={pct > 85 ? "#ef4444" : "#059669"}
                      />
                    );
                  },
                },
                {
                  key: "risk",
                  label: "Risk",
                  render: r => (
                    <StatusBadge status={String(r.risk) === "high" ? "critical" : String(r.risk)} />
                  ),
                },
                {
                  key: "dueDate",
                  label: "Due",
                  render: r => (
                    <span className="text-[13px] text-muted-foreground">{fmtDate(String(r.dueDate))}</span>
                  ),
                },
              ]}
              rows={portfolioProjects as unknown as Record<string, unknown>[]}
              onRowClick={(r) => setSelectedProject(r as unknown as Project)}
            />
          </>
        )}
      </DashPanel>
    </div>
  );
}
