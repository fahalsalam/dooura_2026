import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Maximize2, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ExpandedChart = "performance" | "workHours" | null;

type Period = "week" | "month" | "year";

const DUMMY_PROJECTS = [
  { id: "all", name: "All Projects" },
  { id: "1", name: "Filllo Website" },
  { id: "2", name: "Grab: Mobile App Redesign" },
  { id: "3", name: "Internal Tools" },
];

function getDummyPerformanceData(period: Period, projectId: string): Array<{ day: string; productivity: number; tasks: number }> {
  const seed = projectId === "all" ? 0 : projectId.charCodeAt(0) % 10;
  const base = (i: number) => 70 + (i * 4 + seed * 2) % 25;

  if (period === "week") {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    return days.map((d, i) => ({
      day: d,
      productivity: base(i) + (i % 2 ? 3 : 0),
      tasks: 5 + (i * 2 + seed) % 12,
    }));
  }
  if (period === "month") {
    return Array.from({ length: 4 }, (_, i) => ({
      day: `W${i + 1}`,
      productivity: base(i) + 5,
      tasks: 8 + (i + seed) % 10,
    }));
  }
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return months.map((day, i) => ({
    day,
    productivity: base(i) + (i % 3),
    tasks: 6 + (i + seed) % 14,
  }));
}

interface PerformanceChartsProps {
  performanceData: Array<{ day: string; productivity: number; tasks: number }>;
  workHoursData: Array<{ hour: string; employees: number }>;
  performanceChartConfig: Record<string, { label: string; color: string }>;
  workHoursChartConfig: Record<string, { label: string; color: string }>;
}

export function PerformanceCharts({
  performanceData: propPerformanceData,
  workHoursData,
  performanceChartConfig,
  workHoursChartConfig,
}: PerformanceChartsProps) {
  const [period, setPeriod] = useState<Period>("week");
  const [projectId, setProjectId] = useState<string>("all");
  const [expandedChart, setExpandedChart] = useState<ExpandedChart>(null);

  const performanceData = useMemo(() => {
    const dummy = getDummyPerformanceData(period, projectId);
    if (period === "week" && projectId === "all" && propPerformanceData?.length) return propPerformanceData;
    return dummy;
  }, [period, projectId, propPerformanceData]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
      {/* Task Performance - Smooth Area Chart */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.2 }}
      >
        <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-base font-bold text-foreground">
                  Task Performance
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Productivity and task completion trends
                </CardDescription>
              </div>
              <div className="flex  items-center gap-1">
                <div className="flex rounded-lg border border-border bg-muted/30 p-0.5">
                  {(["week", "month", "year"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      className={cn(
                        "px-2.5 py-1 text-xs font-medium rounded-md transition-colors",
                        period === p
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </button>
                  ))}
                </div>
                <Select value={projectId} onValueChange={setProjectId}>
                  <SelectTrigger className="w-[140px] h-8 text-xs">
                    <SelectValue placeholder="Project" />
                  </SelectTrigger>
                  <SelectContent>
                    {DUMMY_PROJECTS.map((p) => (
                      <SelectItem key={p.id} value={p.id} className="text-xs">
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5 shrink-0"
                  onClick={() => setExpandedChart("performance")}
                  title="Expand to full screen"
                  type="button"
                >
                  <Maximize2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={performanceChartConfig}
              className="mx-auto h-[250px] w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={performanceData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="productivityGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                    dy={5}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                    dx={-5}
                  />
                  <ChartTooltip
                    content={<ChartTooltipContent />}
                    cursor={{ stroke: "#4F46E5", strokeWidth: 1, strokeDasharray: "5 5" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="productivity"
                    stroke="#4F46E5"
                    strokeWidth={3}
                    fill="url(#productivityGradient)"
                    dot={{ fill: "#4F46E5", r: 4 }}
                    activeDot={{ r: 6, fill: "#4F46E5" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartContainer>
          </CardContent>
        </Card>
      </motion.div>

      {/* Work Hours Distribution - Rounded Bar Chart */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.3 }}
      >
        <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold text-foreground">
                  Work Hours Distribution
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Employee activity throughout the day
                </CardDescription>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => setExpandedChart("workHours")}
                title="Expand to full screen"
                type="button"
              >
                <Maximize2 className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={workHoursChartConfig}
              className="mx-auto h-[250px] w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workHoursData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis
                    dataKey="hour"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                    dy={5}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                    dx={-5}
                  />
                  <ChartTooltip
                    content={<ChartTooltipContent />}
                    cursor={{ fill: "rgba(16, 185, 129, 0.1)" }}
                  />
                  <Bar
                    dataKey="employees"
                    fill="#10b981"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={40}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </CardContent>
        </Card>
      </motion.div>

      {/* Fullscreen Task Performance */}
      <Dialog open={expandedChart === "performance"} onOpenChange={(open) => !open && setExpandedChart(null)}>
        <DialogContent
          className="max-w-[95vw] w-full h-[90vh] flex flex-col gap-4 p-6"
          showCloseButton={false}
        >
          <DialogHeader className="flex flex-row items-center justify-between gap-4 border-b pb-4">
            <DialogTitle className="text-lg">Task Performance</DialogTitle>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0"
              onClick={() => setExpandedChart(null)}
              title="Close"
              type="button"
            >
              <X className="h-5 w-5" />
            </Button>
          </DialogHeader>
          <div className="flex-1 min-h-0">
            <ChartContainer
              config={performanceChartConfig}
              className="h-full w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={performanceData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="productivityGradientFullscreen" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                    dy={5}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                    dx={-5}
                  />
                  <ChartTooltip
                    content={<ChartTooltipContent />}
                    cursor={{ stroke: "#4F46E5", strokeWidth: 1, strokeDasharray: "5 5" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="productivity"
                    stroke="#4F46E5"
                    strokeWidth={3}
                    fill="url(#productivityGradientFullscreen)"
                    dot={{ fill: "#4F46E5", r: 4 }}
                    activeDot={{ r: 6, fill: "#4F46E5" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartContainer>
          </div>
        </DialogContent>
      </Dialog>

      {/* Fullscreen Work Hours Distribution */}
      <Dialog open={expandedChart === "workHours"} onOpenChange={(open) => !open && setExpandedChart(null)}>
        <DialogContent
          className="max-w-[95vw] w-full h-[90vh] flex flex-col gap-4 p-6"
          showCloseButton={false}
        >
          <DialogHeader className="flex flex-row items-center justify-between gap-4 border-b pb-4">
            <DialogTitle className="text-lg">Work Hours Distribution</DialogTitle>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0"
              onClick={() => setExpandedChart(null)}
              title="Close"
              type="button"
            >
              <X className="h-5 w-5" />
            </Button>
          </DialogHeader>
          <div className="flex-1 min-h-0">
            <ChartContainer
              config={workHoursChartConfig}
              className="h-full w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workHoursData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis
                    dataKey="hour"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                    dy={5}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                    dx={-5}
                  />
                  <ChartTooltip
                    content={<ChartTooltipContent />}
                    cursor={{ fill: "rgba(16, 185, 129, 0.1)" }}
                  />
                  <Bar
                    dataKey="employees"
                    fill="#10b981"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={40}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default PerformanceCharts;

