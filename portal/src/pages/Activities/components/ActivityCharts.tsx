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
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface ActivityChartsProps {
  reportsByDate: Array<{ date: string; reports: number }>;
  reportsByStatus: Array<{ status: string; count: number }>;
  reportsBySupportType: Array<{ type: string; count: number }>;
}

const STATUS_COLORS: Record<string, string> = {
  open: "#f59e0b",
  "in-progress": "#4F46E5",
  closed: "#10b981",
};

const SUPPORT_TYPE_COLORS = ["#4F46E5", "#10b981", "#8b5cf6", "#f59e0b", "#ef4444"];

export function ActivityCharts({
  reportsByDate,
  reportsByStatus,
  reportsBySupportType,
}: ActivityChartsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
      {/* Reports Over Time */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.2 }}
      >
        <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold text-foreground">
              Reports Over Time
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Daily activity report trends
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{
                reports: {
                  label: "Reports",
                  color: "#4F46E5",
                },
              }}
              className="mx-auto h-[250px] w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={reportsByDate}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="reportsGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis
                    dataKey="date"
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
                    dataKey="reports"
                    stroke="#4F46E5"
                    strokeWidth={3}
                    fill="url(#reportsGradient)"
                    dot={{ fill: "#4F46E5", r: 4 }}
                    activeDot={{ r: 6, fill: "#4F46E5" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartContainer>
          </CardContent>
        </Card>
      </motion.div>

      {/* Status Distribution */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.3 }}
      >
        <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold text-foreground">
              Status Distribution
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Breakdown by report status
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{
                count: {
                  label: "Count",
                  color: "#4F46E5",
                },
              }}
              className="mx-auto h-[250px] w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={reportsByStatus}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis
                    dataKey="status"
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
                    cursor={{ fill: "rgba(59, 130, 246, 0.1)" }}
                  />
                  <Bar
                    dataKey="count"
                    fill="#4F46E5"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={40}
                  >
                    {reportsByStatus.map((entry, index) => {
                      const statusKey = entry.status.toLowerCase().replace(" ", "-");
                      return (
                        <Cell
                          key={`cell-${index}`}
                          fill={STATUS_COLORS[statusKey] || "#4F46E5"}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </CardContent>
        </Card>
      </motion.div>

      {/* Support Type Distribution */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="lg:col-span-2"
      >
        <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold text-foreground">
              Support Type Distribution
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Reports by support type
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{
                count: {
                  label: "Count",
                  color: "#4F46E5",
                },
              }}
              className="mx-auto h-[250px] w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={reportsBySupportType}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis
                    dataKey="type"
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
                    cursor={{ fill: "rgba(59, 130, 246, 0.1)" }}
                  />
                  <Bar
                    dataKey="count"
                    fill="#4F46E5"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={40}
                  >
                    {reportsBySupportType.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={SUPPORT_TYPE_COLORS[index % SUPPORT_TYPE_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

