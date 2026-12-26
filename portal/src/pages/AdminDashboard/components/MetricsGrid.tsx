import { Users, Activity, CheckCircle2, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";
import { DashboardMetrics } from "../types";
import { cn } from "@/lib/utils";

interface MetricsGridProps {
  metrics: DashboardMetrics;
}

const METRIC_CARDS = [
  {
    label: "Total Employees",
    icon: Users,
    valueKey: "totalEmployees" as const,
    shell: "border-indigo-200/70 bg-gradient-to-br from-indigo-50/90 via-white to-white",
    iconWell: "bg-indigo-100 text-indigo-700",
    ring: "#4F46E5",
    percentage: 15,
    trend: "+15%",
  },
  {
    label: "Active Sessions",
    icon: Activity,
    valueKey: "activeSessions" as const,
    shell: "border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 via-white to-white",
    iconWell: "bg-emerald-100 text-emerald-700",
    ring: "#10B981",
    percentage: 25,
    trend: "+25%",
  },
  {
    label: "Tasks Completed",
    icon: CheckCircle2,
    valueKey: "completedTasks" as const,
    shell: "border-violet-200/70 bg-gradient-to-br from-violet-50/90 via-white to-white",
    iconWell: "bg-violet-100 text-violet-700",
    ring: "#7C3AED",
    percentage: 10,
    trend: "+10%",
  },
  {
    label: "Productivity Score",
    icon: TrendingUp,
    valueKey: "productivityScore" as const,
    shell: "border-amber-200/70 bg-gradient-to-br from-amber-50/90 via-white to-white",
    iconWell: "bg-amber-100 text-amber-700",
    ring: "#F59E0B",
    percentage: 12,
    trend: "+12%",
    suffix: "%",
  },
] as const;

function CircularProgress({ percentage, color }: { percentage: number; color: string }) {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <svg width="70" height="70" className="-rotate-90">
      <circle cx="35" cy="35" r={radius} stroke="#E5E7EB" strokeWidth="6" fill="none" />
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
        className="text-xs font-bold"
        style={{ transformOrigin: "35px 35px", transform: "rotate(90deg)" }}
        fill={color}
      >
        {percentage}%
      </text>
    </svg>
  );
}

export function MetricsGrid({ metrics }: MetricsGridProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
      {METRIC_CARDS.map(
        ({ label, icon: Icon, valueKey, shell, iconWell, ring, percentage, trend, ...rest }, index) => {
          const suffix = "suffix" in rest ? rest.suffix : undefined;
          const raw = metrics[valueKey];
          const display = suffix ? `${raw}${suffix}` : String(raw);
          return (
            <motion.div
              key={valueKey}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.06 }}
              className={cn(
                "rounded-2xl border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]",
                shell
              )}
            >
              <div className="mb-3 flex items-start justify-between">
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex items-center gap-2">
                    <div className={cn("rounded-xl p-1.5", iconWell)}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      {label}
                    </p>
                  </div>
                  <p className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                    {display}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-emerald-600">{trend}</p>
                </div>
                <CircularProgress percentage={percentage} color={ring} />
              </div>
            </motion.div>
          );
        }
      )}
    </div>
  );
}

export default MetricsGrid;
