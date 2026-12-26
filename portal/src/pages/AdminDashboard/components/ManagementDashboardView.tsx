import { useMemo } from "react";
import { AlertTriangle, Banknote, Building2, CalendarDays, FolderKanban, Gauge, Landmark, ShieldAlert, TrendingUp, Users, Wallet } from "lucide-react";
import { useCurrency } from "@/lib/currency";
import type { Project } from "../dashboardData";
import {
  KPICard, ProgressBar, AvatarCircle, StatusBadge,
  DashPanel, EmptyState, MiniTable, SimpleBarChart,
} from "./DashboardShared";
import { DashboardHero, HeroChip } from "./DashboardHero";
import { useManagementDashboardCards } from "../hooks/useManagementDashboardCards";
import { useManagementProjectPortfolio } from "../hooks/useManagementProjectPortfolio";
import { useManagementEmployeeUtilization } from "@/renderer/features/employee/dashboard/hooks/useManagementEmployeeUtilization";
import { useManagementDepartmentScorecard } from "../hooks/useManagementDepartmentScorecard";
import { useManagementRiskAndActionItems } from "../hooks/useManagementRiskAndActionItems";
import { useManagementLabourBudgetStatus } from "../hooks/useManagementLabourBudgetStatus";
import { useManagementFinancialSummary } from "../hooks/useManagementFinancialSummary";
import { useManagementRevenueByQuarter } from "../hooks/useManagementRevenueByQuarter";

const ShimmerValue = () => (
  <div className="h-7 w-20 rounded bg-muted animate-pulse" />
);

function splitProjectTitle(name: string): string {
  const idx = name.indexOf("–");
  if (idx === -1) return name.trim();
  return name.slice(0, idx).trim() || name.trim();
}

function labourDisplayPct(p: Project): number {
  return p.portfolioLabourBurnPct ?? Math.round((p.labourActual / Math.max(p.labourBudget, 1)) * 100);
}

function initialsFromEmployeeName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.map(p => p[0]).join("").slice(0, 2).toUpperCase();
}

function utilizationRowStress(u: number, levelTag: string): boolean {
  const tag = levelTag.toUpperCase();
  if (tag === "HIGH" || tag === "CRITICAL") return true;
  return u > 90;
}

function utilizationBarColor(u: number, levelTag: string): string {
  const tag = levelTag.toUpperCase();
  if (tag === "HIGH" || tag === "CRITICAL" || u > 90) return "#ef4444";
  if (tag === "MEDIUM") return "#eab308";
  return "#22c55e";
}

function riskActionCardClass(riskRaw: string): string {
  const r = riskRaw.toUpperCase();
  if (r === "CRITICAL" || r === "HIGH") return "bg-rose-50 border-rose-100";
  if (r === "MEDIUM") return "bg-amber-50 border-amber-100";
  return "bg-slate-50 border-slate-100";
}

function riskActionBadgeStatus(riskRaw: string): string {
  const r = riskRaw.toUpperCase();
  if (r === "CRITICAL") return "critical";
  if (r === "HIGH") return "high";
  if (r === "MEDIUM") return "medium";
  return "low";
}

function labourBudgetBarColor(pct: number, statusRaw: string): string {
  const s = statusRaw.toUpperCase();
  if (s === "HIGH" || s === "CRITICAL" || s === "OVER") return "#ef4444";
  if (s === "MEDIUM" || s === "WARN") return "#eab308";
  if (pct > 85) return "#ef4444";
  if (pct > 70) return "#eab308";
  return "#22c55e";
}

const NO_DATA = "–";

const percent = (n: number) => `${Number(n.toFixed(1))}%`;

export default function ManagementDashboardView() {
  const { format } = useCurrency();
  const { data: cards, isLoading: cardsLoading } = useManagementDashboardCards();
  const { data: portfolioData, isLoading: portfolioLoading } = useManagementProjectPortfolio();
  const { data: employeeUtilData, isLoading: employeeUtilLoading } = useManagementEmployeeUtilization();
  const { data: deptScoreData, isLoading: deptScoreLoading } = useManagementDepartmentScorecard();
  const { data: riskActionData, isLoading: riskActionLoading } = useManagementRiskAndActionItems();
  const { data: labourBudgetData, isLoading: labourBudgetLoading } = useManagementLabourBudgetStatus();
  const { data: financialSummary, isLoading: financialLoading } = useManagementFinancialSummary();
  const { data: revenueByQuarterData, isLoading: revenueQuarterLoading } = useManagementRevenueByQuarter();
  const portfolioProjects = portfolioData ?? [];
  const riskActionRows = riskActionData ?? [];
  const labourBudgetRows = labourBudgetData ?? [];
  const employeeUtilRows = employeeUtilData ?? [];
  const deptScoreRows = deptScoreData ?? [];

  const avgUtil = employeeUtilRows.length
    ? `${Math.round(employeeUtilRows.reduce((a, e) => a + e.utilizationPct, 0) / employeeUtilRows.length)}%`
    : NO_DATA;

  // Everything below comes from the server. A figure that did not arrive shows a dash, never a stand-in.
  const count = (n?: number) => (n != null ? String(n) : cardsLoading ? "" : NO_DATA);
  const short = (n?: number) => (n != null ? format(n, { compact: true }) : financialLoading ? "" : NO_DATA);
  const whole = (n?: number) => (n != null ? format(n, { decimals: 0 }) : NO_DATA);
  const hasRevenue = (financialSummary?.totalRevenuePipeline ?? 0) > 0;
  const marginPct = financialSummary && hasRevenue ? percent(financialSummary.grossMarginPct) : NO_DATA;
  const labourPct =
    financialSummary && hasRevenue
      ? Math.round((financialSummary.labourCostActual / financialSummary.totalRevenuePipeline) * 100)
      : null;

  const revenueByQuarterRows = revenueByQuarterData ?? [];
  // This quarter against the one before it. The rows cover this year only, so the first quarter has no comparison.
  const quarterNow = Math.floor(new Date().getMonth() / 3) + 1;
  const revenueIn = (quarter: number) => revenueByQuarterRows.find((q) => q.quarterNo === quarter)?.revenue ?? 0;
  const revenueBefore = revenueIn(quarterNow - 1);
  const revenueChange = revenueBefore > 0 ? ((revenueIn(quarterNow) - revenueBefore) / revenueBefore) * 100 : null;

  const quarterChartData = useMemo(() => {
    const palette = ["#4F46E5", "#059669", "#f59e0b", "#10b981", "#059669", "#4F46E5"];
    return revenueByQuarterRows.map((q, i) => ({
      label: q.quarterLabel || `Q${q.quarterNo}`,
      value: q.revenue,
      color: palette[i % palette.length],
    }));
  }, [revenueByQuarterRows]);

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
            <HeroChip>
              <Users className="h-3.5 w-3.5" />
              {avgUtil} avg utilization
            </HeroChip>
          </>
        }
        title="Executive overview"
        subtitle={
          <>
            <span className="font-semibold text-white">{cards?.totalProjects ?? NO_DATA}</span> projects in the pipeline
            with a <span className="font-semibold text-white">{marginPct}</span> margin.
          </>
        }
      />

      {/* Executive KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KPICard
          accent="indigo"
          icon={<FolderKanban />}
          label="Total Projects"
          value={count(cards?.totalProjects)}
        >
          {cardsLoading ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="violet"
          icon={<Banknote />}
          label="Revenue Pipeline"
          value={short(financialSummary?.totalRevenuePipeline)}
        >
          {financialLoading ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="amber"
          icon={<Users />}
          label="Labour Cost"
          value={short(financialSummary?.labourCostActual)}
          subtext={labourPct != null ? `${labourPct}% of revenue` : undefined}
        >
          {financialLoading ? <ShimmerValue /> : null}
          {labourPct != null && <ProgressBar value={labourPct} height={4} color={labourPct > 100 ? "#ef4444" : "#f59e0b"} />}
        </KPICard>
        <KPICard
          accent="emerald"
          icon={<TrendingUp />}
          label="Margin"
          value={financialLoading ? "" : marginPct}
        >
          {financialLoading ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="rose"
          icon={<AlertTriangle />}
          label="Delayed / At-Risk"
          value={count(cards?.delayedOrAtRisk)}
        >
          {cardsLoading ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="slate"
          icon={<Gauge />}
          label="Avg Utilization"
          value={employeeUtilLoading ? "" : avgUtil}
        >
          {employeeUtilLoading ? <ShimmerValue /> : null}
        </KPICard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-4">
        {/* Portfolio Overview */}
        <DashPanel icon={<FolderKanban className="h-4 w-4" />} title="Project portfolio" description="Status, progress and risk by project" count={portfolioProjects.length}>
          <div className="h-[320px] overflow-auto">
            {portfolioLoading && portfolioProjects.length === 0 ? (
              <EmptyState label="Loading portfolio…" className="h-full" loading />
            ) : portfolioProjects.length === 0 ? (
              <EmptyState label="No projects in portfolio." className="h-full" />
            ) : (
              <MiniTable<Project>
                columns={[
                  { key: "id", label: "ID", render: r => <span className="font-mono text-[13px] text-muted-foreground">{r.id}</span> },
                  {
                    key: "name",
                    label: "Project",
                    render: r => (
                      <div className="text-[13px] font-semibold text-foreground">{splitProjectTitle(r.name)}</div>
                    ),
                  },
                  { key: "team", label: "Dept", render: r => <span className="text-[13px]">{r.team}</span> },
                  { key: "status", label: "Status", render: r => <StatusBadge status={r.status} /> },
                  { key: "progress", label: "Progress", render: r => <ProgressBar value={r.progress} showLabel className="w-20" /> },
                  {
                    key: "labour",
                    label: "Labour B vs A",
                    render: r => {
                      const pct = labourDisplayPct(r);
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
                    render: r => <StatusBadge status={r.risk === "high" ? "critical" : r.risk} />,
                  },
                ]}
                rows={portfolioProjects}
              />
            )}
          </div>
        </DashPanel>

        <div className="flex flex-col gap-4 min-w-0">
          <DashPanel icon={<ShieldAlert className="h-4 w-4" />} title="Risk & action items" description="What needs a decision" count={riskActionRows.length}>
            <div className="h-[148px] overflow-y-auto overflow-x-hidden">
              {riskActionLoading && riskActionRows.length === 0 ? (
                <EmptyState label="Loading risks…" className="h-full" loading />
              ) : riskActionRows.length === 0 ? (
                <EmptyState label="No risk or action items." className="h-full" />
              ) : (
                <div className="space-y-2">
                  {riskActionRows.map((item, idx) => (
                    <div
                      key={`${item.projectName}-${idx}`}
                      className={`p-2.5 rounded-xl border ${riskActionCardClass(item.risk)}`}
                    >
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-[13px] font-semibold text-foreground leading-snug">
                          {splitProjectTitle(item.projectName)}
                        </span>
                        <StatusBadge status={riskActionBadgeStatus(item.risk)} />
                      </div>
                      <div className="text-[12px] text-muted-foreground mt-1 leading-snug">{item.actionItem}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </DashPanel>

          <DashPanel icon={<Wallet className="h-4 w-4" />} title="Labour budget status" description="Budget used per project" count={labourBudgetRows.length}>
            <div className="h-[148px] overflow-y-auto overflow-x-hidden">
              {labourBudgetLoading && labourBudgetRows.length === 0 ? (
                <EmptyState label="Loading labour budget…" className="h-full" loading />
              ) : labourBudgetRows.length === 0 ? (
                <EmptyState label="No labour budget rows." className="h-full" />
              ) : (
                <div>
                  {labourBudgetRows.map((row, idx) => (
                    <div
                      key={`${row.projectCode}-${idx}`}
                      className="flex items-center gap-2 py-2 border-b border-slate-100 last:border-0"
                    >
                      <div className="w-16 shrink-0 flex flex-col gap-0.5">
                        <span className="text-[12px] font-mono text-muted-foreground truncate" title={row.projectCode}>
                          {row.projectCode}
                        </span>
                        <span className="text-[11px] font-semibold text-muted-foreground uppercase">{row.status}</span>
                      </div>
                      <ProgressBar
                        value={Math.round(row.labourUsedPct)}
                        height={5}
                        showLabel
                        color={labourBudgetBarColor(row.labourUsedPct, row.status)}
                        className="flex-1 min-w-0"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </DashPanel>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <DashPanel icon={<Gauge className="h-4 w-4" />} title="Employee utilization" description="Hours logged this month" count={employeeUtilRows.length}>
          <div className="h-[280px] overflow-y-auto overflow-x-hidden">
            {employeeUtilLoading && employeeUtilRows.length === 0 ? (
              <EmptyState label="Loading utilization…" className="h-full" loading />
            ) : employeeUtilRows.length === 0 ? (
              <EmptyState label="No utilization data." className="h-full" />
            ) : (
              <div className="space-y-0">
                {employeeUtilRows.map((emp, idx) => {
                  const u = Math.min(100, Math.round(emp.utilizationPct));
                  const stressed = utilizationRowStress(u, emp.levelTag);
                  return (
                    <div
                      key={`${emp.employeeName}-${idx}`}
                      className="flex items-center gap-2.5 py-2 border-b border-slate-100 last:border-0"
                    >
                      <AvatarCircle
                        initials={initialsFromEmployeeName(emp.employeeName)}
                        size={22}
                        colorClass={
                          stressed
                            ? "bg-rose-100 text-rose-700"
                            : emp.levelTag.toUpperCase() === "MEDIUM"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-emerald-100 text-emerald-700"
                        }
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-medium text-foreground truncate" title={emp.employeeName}>
                          {emp.employeeName}
                        </div>
                        <div className="text-[12px] text-muted-foreground tabular-nums">
                          {emp.hoursThisMonth.toFixed(1)}h this month · {emp.levelTag}
                        </div>
                        <ProgressBar value={u} height={3} color={utilizationBarColor(u, emp.levelTag)} />
                      </div>
                      <span
                        className={`text-[13px] font-bold min-w-[36px] text-right tabular-nums shrink-0 ${
                          stressed ? "text-rose-600" : emp.levelTag.toUpperCase() === "MEDIUM" ? "text-amber-600" : "text-foreground"
                        }`}
                      >
                        {u}%
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </DashPanel>

        <DashPanel icon={<Building2 className="h-4 w-4" />} title="Department scorecard" description="Score, progress and labour use" count={deptScoreRows.length}>
          <div className="h-[280px] overflow-y-auto overflow-x-hidden">
            {deptScoreLoading && deptScoreRows.length === 0 ? (
              <EmptyState label="Loading scorecard…" className="h-full" loading />
            ) : deptScoreRows.length === 0 ? (
              <EmptyState label="No department scorecard data." className="h-full" />
            ) : (
              <div className="space-y-4 py-1">
                {deptScoreRows.map((d, idx) => {
                  const scoreRounded = Math.round(d.score);
                  const scoreLabel = Number.isInteger(d.score) ? String(d.score) : d.score.toFixed(1);
                  return (
                    <div key={`${d.department}-${idx}`}>
                      <div className="flex justify-between items-center mb-1 gap-2">
                        <span className="text-[13px] font-semibold text-foreground truncate" title={d.department}>
                          {d.department}
                        </span>
                        <span
                          className={`text-base font-bold shrink-0 tabular-nums ${
                            scoreRounded > 75 ? "text-emerald-600" : scoreRounded > 55 ? "text-amber-600" : "text-rose-600"
                          }`}
                        >
                          {scoreLabel}
                        </span>
                      </div>
                      <ProgressBar
                        value={Math.min(100, Math.round(d.score))}
                        height={5}
                        color={scoreRounded > 75 ? "#10b981" : scoreRounded > 55 ? "#f59e0b" : "#f43f5e"}
                      />
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-[12px] text-muted-foreground">
                        <span>{d.projectCount} projects</span>
                        <span className="tabular-nums">Avg: {d.avgProgressPct % 1 === 0 ? String(Math.round(d.avgProgressPct)) : d.avgProgressPct.toFixed(1)}%</span>
                        <span className="tabular-nums">Labour: {d.labourUsedPct % 1 === 0 ? String(Math.round(d.labourUsedPct)) : d.labourUsedPct.toFixed(1)}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </DashPanel>

        <DashPanel icon={<Landmark className="h-4 w-4" />} title="Financial summary" description="Revenue, cost and margin">
          <div className="h-[280px] overflow-y-auto">
            {financialLoading && financialSummary == null ? (
              <EmptyState label="Loading financials…" className="h-full" loading />
            ) : (
              <>
                {[
                  { l: "Total Revenue (Pipeline)", v: whole(financialSummary?.totalRevenuePipeline), colorClass: "text-foreground" },
                  { l: "Labour Cost (Actual)", v: whole(financialSummary?.labourCostActual), colorClass: "text-amber-700" },
                  { l: "Other Expenses", v: whole(financialSummary?.otherExpenses), colorClass: "text-indigo-700 dark:text-indigo-300" },
                  { l: "Total Cost", v: whole(financialSummary?.totalCost), colorClass: "text-rose-600" },
                  { l: "Gross Margin", v: whole(financialSummary?.grossMargin), colorClass: (financialSummary?.grossMargin ?? 0) < 0 ? "text-rose-600" : "text-emerald-600" },
                  {
                    l: "Gross Margin %",
                    v: marginPct,
                    colorClass: (financialSummary?.grossMarginPct ?? 0) < 0 ? "text-rose-600" : "text-emerald-700",
                  },
                ].map((item, i) => (
                  <div key={item.l} className={`flex justify-between py-2 ${i < 5 ? "border-b border-slate-100" : ""}`}>
                    <span className="text-[13px] text-muted-foreground">{item.l}</span>
                    <span className={`text-[13px] font-bold tabular-nums ${item.colorClass}`}>{item.v}</span>
                  </div>
                ))}
                {revenueChange != null && (
                  <div className={`mt-3 p-2.5 rounded-xl text-center ${revenueChange >= 0 ? "bg-emerald-50 dark:bg-emerald-950/40" : "bg-rose-50 dark:bg-rose-950/40"}`}>
                    <div className="text-[12px] text-muted-foreground">Revenue compared with last quarter</div>
                    <div className={`text-2xl font-bold tabular-nums ${revenueChange >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {revenueChange > 0 ? "+" : ""}
                      {percent(revenueChange)}
                    </div>
                  </div>
                )}
                <div className="mt-3">
                  <div className="text-[13px] font-semibold text-muted-foreground mb-2">Revenue by Quarter</div>
                  {revenueQuarterLoading && revenueByQuarterRows.length === 0 ? (
                    <div className="h-[90px] rounded-xl bg-emerald-50 animate-pulse" />
                  ) : quarterChartData.length === 0 ? (
                    <div className="text-[13px] text-muted-foreground py-4 text-center">No quarterly revenue data.</div>
                  ) : (
                    <SimpleBarChart data={quarterChartData} height={90} />
                  )}
                </div>
              </>
            )}
          </div>
        </DashPanel>
      </div>
    </div>
  );
}
