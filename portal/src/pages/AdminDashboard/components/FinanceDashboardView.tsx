import { CalendarDays, Coins, Layers, LineChart, Receipt, Scale, TrendingUp, Users, Wallet, Banknote, Landmark } from "lucide-react";
import { useCurrency } from "@/lib/currency";
import {
  KPICard, ProgressBar, AvatarCircle, StatusBadge,
  DashPanel, EmptyState, MiniTable, SimpleBarChart,
} from "./DashboardShared";
import { DashboardHero, HeroChip } from "./DashboardHero";
import { useFinanceKpiCards } from "../hooks/useFinanceKpiCards";
import { useFinanceLabourByProject } from "../hooks/useFinanceLabourByProject";
import { useFinanceEmployeeCostStructure } from "../hooks/useFinanceEmployeeCostStructure";
import { useFinanceCostCenterSummary } from "../hooks/useFinanceCostCenterSummary";
import { useFinanceEmployeeProfitability } from "../hooks/useFinanceEmployeeProfitability";
import { useFinanceMonthlyTrend } from "../hooks/useFinanceMonthlyTrend";
import type {
  FinanceLabourByProjectRow, FinanceCostStructureRow,
  FinanceCostCenterRow, FinanceProfitabilityRow,
} from "@/services/financeDashboard";

const ShimmerValue = () => <div className="h-7 w-24 rounded bg-muted animate-pulse" />;

/** Compact number with up to 2 decimals and thousands separators, no trailing zeros. */
function fmt2(n: number): string {
  return n.toLocaleString("en", { maximumFractionDigits: 2 });
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

function burnStatusKey(raw: string): string {
  const s = raw.toUpperCase();
  if (s === "CRITICAL" || s === "OVER") return "critical";
  if (s === "HIGH") return "high";
  if (s === "MEDIUM" || s === "WARN" || s === "NEAR") return "medium";
  return "low";
}

function actualBarColor(statusCategory: string): string {
  const s = statusCategory.toLowerCase();
  if (s.includes("over")) return "#ef4444";
  if (s.includes("near") || s.includes("limit")) return "#f97316";
  return "#22c55e";
}

export default function FinanceDashboardView() {
  const { data: kpi, isLoading: kpiLoading } = useFinanceKpiCards();
  const { data: labourData, isLoading: labourLoading } = useFinanceLabourByProject();
  const { data: costStructureData, isLoading: costStructureLoading } = useFinanceEmployeeCostStructure();
  const { data: costCenterData, isLoading: costCenterLoading } = useFinanceCostCenterSummary();
  const { data: profitabilityData, isLoading: profitabilityLoading } = useFinanceEmployeeProfitability();
  const { data: trendData, isLoading: trendLoading } = useFinanceMonthlyTrend(6);

  const { code: currency, format } = useCurrency();
  const short = (n: number) => format(n, { compact: true });
  const whole = (n: number) => format(n, { decimals: 0 });
  const labourRows = labourData ?? [];
  const costStructureRows = costStructureData ?? [];
  const costCenterRows = costCenterData ?? [];
  const profitabilityRows = profitabilityData ?? [];
  const trendRows = trendData ?? [];

  const totalOtherBudget = kpi?.otherExpensesBudget ?? 0;
  const totalOtherActual = kpi?.otherExpensesActual ?? 0;

  const burnPct = kpi ? Math.round(kpi.labourBurnPct) : null;
  const marginPct = kpi ? Math.round(kpi.netMarginPct) : null;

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
            {currency ? (
              <HeroChip>
                <Coins className="h-3.5 w-3.5" />
                {currency}
              </HeroChip>
            ) : null}
          </>
        }
        title="Finance overview"
        subtitle={
          burnPct != null && marginPct != null ? (
            <>
              Labour burn is at <span className="font-semibold text-white">{burnPct}%</span> of budget with a{" "}
              <span className="font-semibold text-white">{marginPct}%</span> net margin.
            </>
          ) : (
            "Budgets, labour cost and profitability across every project."
          )
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KPICard
          accent="indigo"
          icon={<Wallet />}
          label="Total Budget"
          value={kpi ? short(kpi.totalBudget) : "—"}
          change={kpi?.totalBudgetYoYPct != null ? `${Math.abs(kpi.totalBudgetYoYPct)}%` : undefined}
          changeType={kpi?.totalBudgetYoYPct != null ? (kpi.totalBudgetYoYPct >= 0 ? "up" : "down") : undefined}
        >
          {kpiLoading && !kpi ? <ShimmerValue /> : null}
        </KPICard>

        <KPICard accent="violet" icon={<Receipt />} label="Total Spent" value={kpi ? short(kpi.totalSpent) : "—"}>
          {kpi ? <ProgressBar value={Math.round(kpi.totalSpentPctOfBudget)} height={4} showLabel /> : kpiLoading ? <ShimmerValue /> : null}
        </KPICard>

        <KPICard accent="amber" icon={<Users />} label="Labour Budget" value={kpi ? short(kpi.labourBudget) : "—"}>
          {kpi ? (
            <ProgressBar
              value={Math.round(kpi.labourBurnPct)}
              height={4}
              showLabel
              color={kpi.labourBurnPct > 85 ? "#ef4444" : "#22c55e"}
            />
          ) : kpiLoading ? <ShimmerValue /> : null}
        </KPICard>

        <KPICard
          accent="rose"
          icon={<Scale />}
          label="Labour Variance"
          value={kpi ? short(kpi.labourVariance) : "—"}
          change={kpi && kpi.labourBudget > 0 ? `${Math.abs(Math.round((kpi.labourVariance / kpi.labourBudget) * 100))}% ${kpi.labourVariance >= 0 ? "under" : "over"}` : undefined}
          changeType={kpi ? (kpi.labourVariance >= 0 ? "up" : "down") : undefined}
        >
          {kpiLoading && !kpi ? <ShimmerValue /> : null}
        </KPICard>

        <KPICard
          accent="slate"
          icon={<Layers />}
          label="Other Expenses"
          value={kpi ? short(kpi.otherExpensesActual) : "—"}
          subtext={kpi ? `of ${short(kpi.otherExpensesBudget)} budgeted` : undefined}
        >
          {kpiLoading && !kpi ? <ShimmerValue /> : null}
        </KPICard>

        <KPICard
          accent="emerald"
          icon={<TrendingUp />}
          label="Net Margin"
          value={kpi ? `${Math.round(kpi.netMarginPct)}%` : "—"}
          change={kpi?.netMarginYoYPct != null ? `${Math.abs(kpi.netMarginYoYPct)}%` : undefined}
          changeType={kpi?.netMarginYoYPct != null ? (kpi.netMarginYoYPct >= 0 ? "up" : "down") : undefined}
        >
          {kpiLoading && !kpi ? <ShimmerValue /> : null}
        </KPICard>
      </div>
      {/* Labour Budget vs Actual */}
      <DashPanel icon={<Wallet className="h-4 w-4" />} title="Labour cost vs budget" description="Budgeted vs actual, by project" count={labourRows.length}>
        {labourLoading && !labourRows.length ? (
          <EmptyState label="Loading labour figures…" className="h-[260px]" loading />
        ) : labourRows.length === 0 ? (
          <EmptyState label="No projects with a labour budget yet." className="h-[260px]" />
        ) : (
          <div className="h-[260px] overflow-y-auto overflow-x-hidden">
            <MiniTable<FinanceLabourByProjectRow>
              columns={[
                { key: "projectCode", label: "Project", render: r => <span className="font-mono text-[13px] text-muted-foreground">{r.projectCode}</span> },
                { key: "projectName", label: "Name", render: r => <span className="text-[13px] font-medium">{r.projectName.split("–")[0]?.trim() ?? r.projectName}</span> },
                { key: "labourBudget", label: "Labour Budget", align: "right", render: r => <span className="tabular-nums text-[13px]">{short(r.labourBudget)}</span> },
                { key: "actualCost", label: "Actual Cost", align: "right", render: r => (
                  <span className={`tabular-nums text-[13px] font-semibold ${r.burnPct > 90 ? "text-red-500" : "text-foreground"}`}>{short(r.actualCost)}</span>
                ) },
                { key: "variance", label: "Variance", align: "right", render: r => (
                  <span className={`tabular-nums text-[13px] font-semibold ${r.variance >= 0 ? "text-green-600" : "text-red-500"}`}>{r.variance >= 0 ? "+" : "−"}{short(Math.abs(r.variance))}</span>
                ) },
                { key: "burnPct", label: "Burn %", align: "center", render: r => (
                  <ProgressBar value={Math.round(r.burnPct)} showLabel className="w-20" color={r.burnPct > 85 ? "#ef4444" : "#22c55e"} />
                ) },
                { key: "burnStatus", label: "Status", render: r => <StatusBadge status={burnStatusKey(r.burnStatus)} /> },
              ]}
              rows={labourRows}
            />
          </div>
        )}
      </DashPanel>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        {/* Employee Cost Structure */}
        <DashPanel icon={<Users className="h-4 w-4" />} title="Employee cost structure" description="Hourly cost, bill rate and recovery" count={costStructureRows.length}>
          {costStructureLoading && !costStructureRows.length ? (
            <EmptyState label="Loading employee costs…" className="h-[280px]" loading />
          ) : costStructureRows.length === 0 ? (
            <EmptyState label="No employees with an hourly rate set." className="h-[280px]" />
          ) : (
            <div className="h-[280px] overflow-y-auto overflow-x-hidden">
              <MiniTable<FinanceCostStructureRow>
                columns={[
                  { key: "employeeName", label: "Employee", render: r => <div className="flex items-center gap-2"><AvatarCircle initials={initials(r.employeeName)} size={20} /><div><div className="text-[13px] font-semibold">{r.employeeName}</div>{r.employeeRole ? <div className="text-[11px] text-muted-foreground">{r.employeeRole}</div> : null}</div></div> },
                  { key: "basePerHr", label: "Base/hr", align: "right", render: r => <span className="text-[13px] tabular-nums">{fmt2(r.basePerHr)}</span> },
                  { key: "overheadPerHr", label: "OH/hr", align: "right", render: r => <span className="text-[13px] tabular-nums text-cyan-600">{fmt2(r.overheadPerHr)}</span> },
                  { key: "totalPerHr", label: "Total/hr", align: "right", render: r => <span className="text-[13px] font-bold tabular-nums">{fmt2(r.totalPerHr)}</span> },
                  { key: "billRatePerHr", label: "Bill Rate", align: "right", render: r => <span className="text-[13px] tabular-nums text-indigo-600">{fmt2(r.billRatePerHr)}</span> },
                  { key: "marginPerHr", label: "Margin", align: "right", render: r => <span className={`text-[13px] font-semibold ${r.marginPerHr >= 0 ? "text-green-600" : "text-red-500"}`}>{r.marginPerHr >= 0 ? "+" : ""}{fmt2(r.marginPerHr)}</span> },
                  { key: "recoveryPct", label: "Rec %", align: "center", render: r => <span className={`text-[13px] font-semibold ${r.recoveryPct >= 100 ? "text-green-600" : "text-red-500"}`}>{Math.round(r.recoveryPct)}%</span> },
                ]}
                rows={costStructureRows}
              />
            </div>
          )}
          <div className="flex gap-3 mt-2 text-[11px] text-muted-foreground">
            <span>Base = hourly rate</span>
            <span>·</span>
            <span className="text-cyan-600">OH = overhead allocated</span>
          </div>
        </DashPanel>

        {/* Cost Centers */}
        <DashPanel icon={<Landmark className="h-4 w-4" />} title="Cost centers" description="Budgeted vs actual spend" count={costCenterRows.length}>
          {costCenterLoading && !costCenterRows.length ? (
            <EmptyState label="Loading cost centers…" className="h-[280px]" loading />
          ) : costCenterRows.length === 0 ? (
            <EmptyState label="No cost centers defined on any project yet." className="h-[280px]" />
          ) : (
            <div className="h-[280px] overflow-y-auto overflow-x-hidden flex flex-col">
              <MiniTable<FinanceCostCenterRow>
                columns={[
                  { key: "costCenterCode", label: "Code", render: r => <span className="font-mono text-[13px] text-muted-foreground">{r.costCenterCode}</span> },
                  { key: "costCenterName", label: "Cost Center", render: r => <span className="text-[13px] font-medium">{r.costCenterName}</span> },
                  { key: "budgeted", label: "Budgeted", align: "right", render: r => <span className="text-[13px] tabular-nums">{short(r.budgeted)}</span> },
                  { key: "actual", label: "Actual", align: "right", render: r => <span className="text-[13px] font-semibold tabular-nums">{short(r.actual)}</span> },
                  { key: "usedPct", label: "Used", align: "center", render: r => <ProgressBar value={Math.round(r.usedPct)} showLabel className="w-16" /> },
                ]}
                rows={costCenterRows}
              />
              <div className="flex justify-between py-2 mt-auto border-t border-border text-[13px] font-bold">
                <span>Total</span>
                <span>{short(totalOtherActual)} / {short(totalOtherBudget)}</span>
              </div>
            </div>
          )}
        </DashPanel>
      </div>

      {/* Employee Profitability */}
      <DashPanel icon={<Banknote className="h-4 w-4" />} title="Employee profitability" description="Total cost vs billable revenue per employee, current month (timer-based hours)" count={profitabilityRows.length}>
        {profitabilityLoading && !profitabilityRows.length ? (
          <EmptyState label="Loading profitability…" className="h-[260px]" loading />
        ) : profitabilityRows.length === 0 ? (
          <EmptyState label="No profitability data for this month yet." className="h-[260px]" />
        ) : (
          <div className="h-[260px] overflow-y-auto overflow-x-hidden">
            <MiniTable<FinanceProfitabilityRow>
              columns={[
                { key: "employeeName", label: "Employee", render: r => <div className="flex items-center gap-2"><AvatarCircle initials={initials(r.employeeName)} size={20} /><span className="text-[13px] font-semibold">{r.employeeName}</span></div> },
                { key: "salaryMonthly", label: "Salary/mo", align: "right", render: r => <span className="text-[13px] tabular-nums">{whole(r.salaryMonthly)}</span> },
                { key: "totalCostMonthly", label: "Total Cost/mo", align: "right", render: r => <span className="text-[13px] tabular-nums">{whole(r.totalCostMonthly)}</span> },
                { key: "billableRevMonthly", label: "Billable Rev/mo", align: "right", render: r => <span className="text-[13px] tabular-nums text-indigo-600">{whole(r.billableRevMonthly)}</span> },
                { key: "profitLossMonthly", label: "P/L", align: "right", render: r => <span className={`text-[13px] font-bold ${r.profitLossMonthly >= 0 ? "text-green-600" : "text-red-500"}`}>{r.profitLossMonthly >= 0 ? "+" : "−"}{whole(Math.abs(r.profitLossMonthly))}</span> },
                { key: "utilizationPct", label: "Utilization", align: "center", render: r => <ProgressBar value={Math.round(r.utilizationPct)} showLabel className="w-16" color={r.utilizationPct > 90 ? "#ef4444" : "#22c55e"} /> },
                { key: "hrsMonthly", label: "Hrs/Mo", align: "right", render: r => <span className="text-[13px] tabular-nums">{fmt2(r.hrsMonthly)}h</span> },
              ]}
              rows={profitabilityRows}
            />
          </div>
        )}
      </DashPanel>

      {/* Monthly Labour Budget Trend */}
      <DashPanel icon={<LineChart className="h-4 w-4" />} title="Monthly labour cost" description={`Budget vs actual in thousands${currency ? ` of ${currency}` : ""}`}>
        {trendLoading && !trendRows.length ? (
          <EmptyState label="Loading monthly trend…" className="h-[220px]" loading />
        ) : trendRows.length === 0 ? (
          <EmptyState label="No monthly labour data yet." className="h-[220px]" />
        ) : (
          <div className="h-[220px] overflow-hidden flex flex-col">
            <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
              <div>
                <div className="text-[13px] font-semibold text-muted-foreground mb-2">Budgeted</div>
                <SimpleBarChart
                  data={trendRows.map(r => ({ label: r.monthLabel, value: Math.round(r.budgetAedThousands), color: "#4F46E5" }))}
                  height={120}
                />
              </div>
              <div>
                <div className="text-[13px] font-semibold text-muted-foreground mb-2">Actual</div>
                <SimpleBarChart
                  data={trendRows.map(r => ({ label: r.monthLabel, value: Math.round(r.actualAedThousands), color: actualBarColor(r.statusCategory) }))}
                  height={120}
                />
              </div>
            </div>
            <div className="flex gap-4 mt-2 text-[11px] text-muted-foreground">
              {[{ c: "#22c55e", l: "Under budget" }, { c: "#f97316", l: "Near limit" }, { c: "#ef4444", l: "Over budget" }].map(x => (
                <span key={x.l} className="flex items-center gap-1">
                  <span className="w-2 h-1.5 rounded inline-block" style={{ background: x.c }} />{x.l}
                </span>
              ))}
            </div>
          </div>
        )}
      </DashPanel>
    </div>
  );
}
