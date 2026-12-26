import { FileText, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";

interface ActivityMetrics {
  totalReports: number;
  openReports: number;
  inProgressReports: number;
  closedReports: number;
  averageResolutionTime: number;
  completionRate: number;
}

interface ActivityMetricsGridProps {
  metrics: ActivityMetrics;
}

const METRIC_CARDS = [
  {
    label: "Total Reports",
    icon: FileText,
    valueKey: "totalReports" as const,
    color: "#4F46E5",
    bgColor: "bg-indigo-50",
    percentage: 0,
    trend: "+12%",
    suffix: undefined,
  },
  {
    label: "Open Reports",
    icon: AlertCircle,
    valueKey: "openReports" as const,
    color: "#f59e0b",
    bgColor: "bg-amber-50",
    percentage: 0,
    trend: "+5%",
    suffix: undefined,
  },
  {
    label: "In Progress",
    icon: Clock,
    valueKey: "inProgressReports" as const,
    color: "#4F46E5",
    bgColor: "bg-indigo-50",
    percentage: 0,
    trend: "+8%",
    suffix: undefined,
  },
  {
    label: "Closed Reports",
    icon: CheckCircle2,
    valueKey: "closedReports" as const,
    color: "#10b981",
    bgColor: "bg-green-50",
    percentage: 0,
    trend: "+15%",
    suffix: undefined,
  },
] as const;

function CircularProgress({ percentage, color }: { percentage: number; color: string }) {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <svg width="70" height="70" className="transform -rotate-90">
      <circle
        cx="35"
        cy="35"
        r={radius}
        stroke="#e5e7eb"
        strokeWidth="6"
        fill="none"
      />
      <motion.circle
        cx="35"
        cy="35"
        r={radius}
        stroke={color}
        strokeWidth="6"
        fill="none"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 1, ease: "easeOut" }}
      />
      <text
        x="35"
        y="35"
        textAnchor="middle"
        dy="6"
        className="text-xs font-bold transform rotate-90"
        style={{ transformOrigin: "35px 35px" }}
        fill={color}
      >
        {percentage}%
      </text>
    </svg>
  );
}

export function ActivityMetricsGrid({ metrics }: ActivityMetricsGridProps) {
  const calculatePercentage = (value: number, total: number) => {
    return total > 0 ? Math.round((value / total) * 100) : 0;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
      {METRIC_CARDS.map(({ label, icon: Icon, valueKey, suffix, color, bgColor, trend }, index) => {
        const value = metrics[valueKey];
        const percentage = calculatePercentage(value, metrics.totalReports);

        return (
          <motion.div
            key={valueKey}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="border shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <div className={`p-1.5 ${bgColor} rounded-lg`}>
                        <Icon className="h-3.5 w-3.5" style={{ color }} />
                      </div>
                      <p className="text-xs font-medium text-muted-foreground">{label}</p>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <p className="text-2xl font-bold text-foreground">
                        {value}{suffix ?? ""}
                      </p>
                      <span className="text-xs font-semibold text-green-600">{trend}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {valueKey === "totalReports" && `${metrics.inProgressReports} In Progress`}
                      {valueKey === "openReports" && "Requires attention"}
                      {valueKey === "inProgressReports" && "Currently active"}
                      {valueKey === "closedReports" && "Completed this month"}
                    </p>
                  </div>
                  <CircularProgress percentage={percentage} color={color} />
                </div>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}

