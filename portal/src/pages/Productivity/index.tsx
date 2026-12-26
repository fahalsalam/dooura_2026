import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Pie,
  PieChart,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from "recharts";
import {
  Users,
  TrendingUp,
  Clock,
  Award,
  Filter,
  ChevronRight,
  Monitor,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type DistributionSlice = {
  name: string;
  value: number;
  color: string;
};

export type ProductivityRow = {
  id: string;
  user: string;
  date: string;
  device: string;
  workScheduled: string;
  login: string;
  idleTime: string;
  activeTime: string;
  score: number;
  rank: number;
  activeChart: DistributionSlice[];
  timeline: DistributionSlice[];
  details: string;
};

type ExpandedChart = {
  user: string;
  chartType: "activeChart" | "timeline";
  data: DistributionSlice[];
};

export const PRODUCTIVITY_ROWS: ProductivityRow[] = [
  {
    id: "USR-1001",
    user: "Aisha Rahman",
    date: "2026-03-23",
    device: "Windows",
    workScheduled: "09:00 - 17:00",
    login: "08:56",
    idleTime: "00:42",
    activeTime: "06:58",
    score: 91,
    rank: 1,
    activeChart: [
      { name: "Active", value: 78, color: "#22c55e" },
      { name: "Idle", value: 14, color: "#f59e0b" },
      { name: "Away", value: 8, color: "#ef4444" },
    ],
    timeline: [
      { name: "Morning", value: 36, color: "#4F46E5" },
      { name: "Afternoon", value: 44, color: "#8b5cf6" },
      { name: "Evening", value: 20, color: "#8B5CF6" },
    ],
    details: "Strong consistency and low idle periods.",
  },
  {
    id: "USR-1002",
    user: "Ravi Kumar",
    date: "2026-03-23",
    device: "macOS",
    workScheduled: "10:00 - 18:00",
    login: "10:05",
    idleTime: "01:08",
    activeTime: "06:11",
    score: 84,
    rank: 2,
    activeChart: [
      { name: "Active", value: 70, color: "#22c55e" },
      { name: "Idle", value: 20, color: "#f59e0b" },
      { name: "Away", value: 10, color: "#ef4444" },
    ],
    timeline: [
      { name: "Morning", value: 30, color: "#4F46E5" },
      { name: "Afternoon", value: 46, color: "#8b5cf6" },
      { name: "Evening", value: 24, color: "#8B5CF6" },
    ],
    details: "Good afternoon productivity, morning can improve.",
  },
  {
    id: "USR-1003",
    user: "Fatima Noor",
    date: "2026-03-22",
    device: "Windows",
    workScheduled: "08:30 - 16:30",
    login: "08:34",
    idleTime: "00:55",
    activeTime: "06:35",
    score: 79,
    rank: 3,
    activeChart: [
      { name: "Active", value: 66, color: "#22c55e" },
      { name: "Idle", value: 24, color: "#f59e0b" },
      { name: "Away", value: 10, color: "#ef4444" },
    ],
    timeline: [
      { name: "Morning", value: 40, color: "#4F46E5" },
      { name: "Afternoon", value: 34, color: "#8b5cf6" },
      { name: "Evening", value: 26, color: "#8B5CF6" },
    ],
    details: "Steady output with moderate idle intervals.",
  },
  {
    id: "USR-1004",
    user: "John Mathew",
    date: "2026-03-22",
    device: "Linux",
    workScheduled: "09:30 - 17:30",
    login: "09:41",
    idleTime: "01:22",
    activeTime: "05:56",
    score: 73,
    rank: 4,
    activeChart: [
      { name: "Active", value: 61, color: "#22c55e" },
      { name: "Idle", value: 27, color: "#f59e0b" },
      { name: "Away", value: 12, color: "#ef4444" },
    ],
    timeline: [
      { name: "Morning", value: 27, color: "#4F46E5" },
      { name: "Afternoon", value: 49, color: "#8b5cf6" },
      { name: "Evening", value: 24, color: "#8B5CF6" },
    ],
    details: "Late login trend and high idle in first half.",
  },
];

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getScoreColor(score: number) {
  if (score >= 85) return "text-emerald-700 bg-emerald-50 border-emerald-200";
  if (score >= 70) return "text-amber-700 bg-amber-50 border-amber-200";
  return "text-red-700 bg-red-50 border-red-200";
}

function getRankBadge(rank: number) {
  if (rank === 1) return { emoji: "ðŸ¥‡", cls: "text-yellow-600 font-bold" };
  if (rank === 2) return { emoji: "ðŸ¥ˆ", cls: "text-muted-foreground font-bold" };
  if (rank === 3) return { emoji: "ðŸ¥‰", cls: "text-amber-600 font-bold" };
  return { emoji: `#${rank}`, cls: "text-muted-foreground font-semibold" };
}

function PiePreview({ data, size = 44 }: { data: DistributionSlice[]; size?: number }) {
  return (
    <div style={{ width: size, height: size }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={size * 0.24}
            outerRadius={size * 0.44}
            stroke="none"
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${color}`}>
        <Icon className="h-4 w-4 text-white" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
        <p className="text-base font-bold text-foreground leading-tight">{value}</p>
        {sub && <p className="text-[10px] text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

export default function ProductivityPage() {
  const navigate = useNavigate();
  const [expandedChart, setExpandedChart] = useState<ExpandedChart | null>(null);
  const [userFilter, setUserFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [deviceFilter, setDeviceFilter] = useState("all");

  const users = useMemo(
    () => Array.from(new Set(PRODUCTIVITY_ROWS.map((r) => r.user))),
    []
  );
  const devices = useMemo(
    () => Array.from(new Set(PRODUCTIVITY_ROWS.map((r) => r.device))),
    []
  );

  const tableData = useMemo(
    () =>
      PRODUCTIVITY_ROWS.filter((row) => {
        const matchesUser = userFilter === "all" || row.user === userFilter;
        const matchesDate = !dateFilter || row.date === dateFilter;
        const matchesDevice = deviceFilter === "all" || row.device === deviceFilter;
        return matchesUser && matchesDate && matchesDevice;
      }),
    [userFilter, dateFilter, deviceFilter]
  );

  const avgScore = Math.round(
    PRODUCTIVITY_ROWS.reduce((s, r) => s + r.score, 0) / PRODUCTIVITY_ROWS.length
  );
  const topPerformer = PRODUCTIVITY_ROWS.find((r) => r.rank === 1)?.user ?? "â€”";

  const isFiltered = userFilter !== "all" || dateFilter !== "" || deviceFilter !== "all";

  return (
    <div className="space-y-4 bg-white px-0 pb-4">
      <PageHeader
        title="Team Productivity"
        description="Monitor and analyse your team's daily output."
      />

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 px-6 md:grid-cols-4">
        <SummaryCard icon={Users} label="Total Members" value={String(PRODUCTIVITY_ROWS.length)} color="bg-indigo-500" />
        <SummaryCard icon={TrendingUp} label="Avg Score" value={`${avgScore}%`} sub="This period" color="bg-emerald-500" />
        <SummaryCard icon={Award} label="Top Performer" value={topPerformer} color="bg-violet-500" />
        <SummaryCard icon={Clock} label="Avg Active Time" value="06:25" sub="hrs / day" color="bg-amber-500" />
      </div>

      {/* Filter bar */}
      <div className="mx-6 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
        <Filter className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="text-xs font-medium text-muted-foreground mr-1">Filters:</span>

        <select
          className="h-8 rounded-lg border border-border bg-muted px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500"
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
        >
          <option value="all">All Users</option>
          {users.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>

        <input
          type="date"
          className="h-8 rounded-lg border border-border bg-muted px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
        />

        <select
          className="h-8 rounded-lg border border-border bg-muted px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500"
          value={deviceFilter}
          onChange={(e) => setDeviceFilter(e.target.value)}
        >
          <option value="all">All Devices</option>
          {devices.map((d) => <option key={d} value={d}><Monitor className="inline h-3 w-3" /> {d}</option>)}
        </select>

        {isFiltered && (
          <button
            className="ml-auto text-xs text-indigo-600 hover:underline"
            onClick={() => { setUserFilter("all"); setDateFilter(""); setDeviceFilter("all"); }}
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="mx-6 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted">
              <TableHead className="h-9 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">User</TableHead>
              <TableHead className="h-9 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Scheduled</TableHead>
              <TableHead className="h-9 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Login</TableHead>
              <TableHead className="h-9 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Device</TableHead>
              <TableHead className="h-9 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Idle</TableHead>
              <TableHead className="h-9 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Active</TableHead>
              <TableHead className="h-9 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Activity</TableHead>
              <TableHead className="h-9 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Score</TableHead>
              <TableHead className="h-9 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Timeline</TableHead>
              <TableHead className="h-9 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableData.map((row) => {
              const rank = getRankBadge(row.rank);
              return (
                <TableRow
                  key={row.id}
                  className="group border-border hover:bg-indigo-50/40 transition-colors"
                >
                  {/* User */}
                  <TableCell className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-[11px] font-bold text-white">
                        {getInitials(row.user)}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-foreground">{row.user}</p>
                        <p className="text-[10px] text-muted-foreground">{row.id}</p>
                      </div>
                    </div>
                  </TableCell>

                  {/* Scheduled */}
                  <TableCell className="px-3 py-2.5 text-xs text-muted-foreground">{row.workScheduled}</TableCell>

                  {/* Login */}
                  <TableCell className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-green-50 px-1.5 py-0.5 text-[11px] font-medium text-green-700 border border-green-100">
                      {row.login}
                    </span>
                  </TableCell>

                  {/* Device */}
                  <TableCell className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                      <Monitor className="h-2.5 w-2.5" />
                      {row.device}
                    </span>
                  </TableCell>

                  {/* Idle */}
                  <TableCell className="px-3 py-2.5">
                    <span className="text-[11px] font-medium text-amber-600">{row.idleTime}</span>
                  </TableCell>

                  {/* Active */}
                  <TableCell className="px-3 py-2.5">
                    <span className="text-[11px] font-medium text-emerald-600">{row.activeTime}</span>
                  </TableCell>

                  {/* Active Chart */}
                  <TableCell className="px-3 py-2.5">
                    <button
                      type="button"
                      title="Click to expand"
                      className="rounded-lg p-0.5 ring-2 ring-transparent hover:ring-indigo-300 transition-all"
                      onClick={() => setExpandedChart({ user: row.user, chartType: "activeChart", data: row.activeChart })}
                    >
                      <PiePreview data={row.activeChart} />
                    </button>
                  </TableCell>

                  {/* Score */}
                  <TableCell className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className={`inline-block rounded-md border px-2 py-0.5 text-xs font-bold ${getScoreColor(row.score)}`}>
                        {row.score}
                      </span>
                      <span className={rank.cls + " text-sm"}>{rank.emoji}</span>
                    </div>
                  </TableCell>

                  {/* Timeline */}
                  <TableCell className="px-3 py-2.5">
                    <button
                      type="button"
                      title="Click to expand"
                      className="rounded-lg p-0.5 ring-2 ring-transparent hover:ring-violet-300 transition-all"
                      onClick={() => setExpandedChart({ user: row.user, chartType: "timeline", data: row.timeline })}
                    >
                      <PiePreview data={row.timeline} />
                    </button>
                  </TableCell>

                  {/* Action */}
                  <TableCell className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => navigate(`/app/productivity/${row.id}`)}
                      className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700 transition-colors"
                    >
                      Details
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  </TableCell>
                </TableRow>
              );
            })}
            {tableData.length === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-xs text-muted-foreground">
                  No records match the selected filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Chart expand modal */}
      <Dialog open={Boolean(expandedChart)} onOpenChange={(open) => !open && setExpandedChart(null)}>
        <DialogContent className="max-w-md">
          {expandedChart && (
            <>
              <DialogHeader>
                <DialogTitle className="text-sm">
                  {expandedChart.chartType === "activeChart"
                    ? `${expandedChart.user} â€” Activity Breakdown`
                    : `${expandedChart.user} â€” Timeline Distribution`}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Percentage split across each category.
                </DialogDescription>
              </DialogHeader>

              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expandedChart.data}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={54}
                      outerRadius={90}
                      stroke="none"
                      label={({ name, value }) => `${name}: ${value}%`}
                      labelLine={false}
                    >
                      {expandedChart.data.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip formatter={(v: number) => [`${v}%`, "Share"]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {expandedChart.data.map((item) => (
                  <div key={item.name} className="rounded-lg border border-border bg-muted p-2 text-center">
                    <span
                      className="mx-auto mb-1 block h-2 w-8 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <p className="text-[10px] text-muted-foreground">{item.name}</p>
                    <p className="text-sm font-bold text-foreground">{item.value}%</p>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-1">
                <Button size="sm" variant="outline" onClick={() => setExpandedChart(null)}>
                  Close
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
