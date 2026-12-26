import { useState, useMemo } from "react";
import { Activity, Clock, AlertCircle, TrendingUp, Users, User } from "lucide-react";
import { motion } from "framer-motion";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmployeePerformance } from "../types";
import { cn } from "@/lib/utils";

interface Props {
  employees: EmployeePerformance[];
}

type ViewMode = "employee" | "team";

const STATUS_CONFIG = {
  active: {
    icon: Activity,
    color: "bg-green-100 text-green-700 border-green-200",
    dotColor: "bg-green-500",
  },
  break: {
    icon: Clock,
    color: "bg-yellow-100 text-yellow-700 border-yellow-200",
    dotColor: "bg-yellow-500",
  },
  offline: {
    icon: AlertCircle,
    color: "bg-muted text-foreground border-border",
    dotColor: "bg-gray-500",
  },
} as const;

function groupByTeam(employees: EmployeePerformance[]): { team: string; productivity: number; tasksCompleted: number; workHours: number; members: number; activeCount: number }[] {
  const map = new Map<string, { productivity: number; tasksCompleted: number; workHours: number; members: number; activeCount: number }>();
  for (const emp of employees) {
    const team = emp.team ?? emp.role ?? "Other";
    const existing = map.get(team);
    if (existing) {
      existing.productivity += emp.productivity;
      existing.tasksCompleted += emp.tasksCompleted;
      existing.workHours += emp.workHours;
      existing.members += 1;
      if (emp.status === "active") existing.activeCount += 1;
    } else {
      map.set(team, {
        productivity: emp.productivity,
        tasksCompleted: emp.tasksCompleted,
        workHours: emp.workHours,
        members: 1,
        activeCount: emp.status === "active" ? 1 : 0,
      });
    }
  }
  return Array.from(map.entries()).map(([team, data]) => ({
    team,
    productivity: Math.round(data.productivity / data.members),
    tasksCompleted: data.tasksCompleted,
    workHours: Math.round((data.workHours * data.members) * 10) / 10,
    members: data.members,
    activeCount: data.activeCount,
  }));
}

export function EmployeePerformanceSection({ employees }: Props) {
  const [viewMode, setViewMode] = useState<ViewMode>("employee");

  const teamData = useMemo(() => groupByTeam(employees), [employees]);

  return (
    <Card className="lg:col-span-2 border shadow-sm hover:shadow-md transition-all duration-300">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              Employee Performance
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              {viewMode === "employee" ? "Individual productivity overview" : "Team productivity overview"}
            </CardDescription>
          </div>
          <div className="flex rounded-lg border border-border bg-muted/30 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("employee")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors",
                viewMode === "employee"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <User className="h-3.5 w-3.5" />
              Employee wise
            </button>
            <button
              type="button"
              onClick={() => setViewMode("team")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors",
                viewMode === "team"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Users className="h-3.5 w-3.5" />
              Team wise
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {viewMode === "employee" ? (
          <div className="space-y-2">
            {employees.map((employee, index) => {
              const status = STATUS_CONFIG[employee.status] ?? STATUS_CONFIG.offline;
              const StatusIcon = status.icon;

              return (
                <motion.div
                  key={employee.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="flex items-center justify-between p-3 bg-card border border-border rounded-lg hover:bg-muted/50 transition-all duration-200"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="relative">
                      <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-lg flex items-center justify-center shadow-sm">
                        <span className="text-xs font-bold text-white">
                          {employee.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </span>
                      </div>
                      <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 ${status.dotColor} rounded-full border-2 border-white`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-foreground truncate">{employee.name}</p>
                      <p className="text-xs text-muted-foreground">{employee.role}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="hidden sm:flex flex-col items-end gap-1">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-3 w-3 text-indigo-600" />
                        <span className="text-xs font-medium text-muted-foreground">Productivity</span>
                      </div>
                      <div className="w-24">
                        <Progress value={employee.productivity} className="h-1.5" />
                      </div>
                      <span className="text-xs font-bold text-foreground">{employee.productivity}%</span>
                    </div>

                    <div className="text-center min-w-[50px]">
                      <p className="text-base font-bold text-foreground">{employee.tasksCompleted}</p>
                      <p className="text-xs text-muted-foreground">Tasks</p>
                    </div>

                    <Badge className={`${status.color} text-xs px-2 py-1 gap-1.5`}>
                      <StatusIcon className="h-3 w-3" />
                      <span className="capitalize hidden sm:inline">{employee.status}</span>
                    </Badge>
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {teamData.map((row, index) => (
              <motion.div
                key={row.team}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="flex items-center justify-between p-3 bg-card border border-border rounded-lg hover:bg-muted/50 transition-all duration-200"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-sm">
                    <Users className="h-5 w-5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-foreground truncate">{row.team}</p>
                    <p className="text-xs text-muted-foreground">
                      {row.members} member{row.members !== 1 ? "s" : ""} Â· {row.activeCount} active
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="hidden sm:flex flex-col items-end gap-1">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-3 w-3 text-indigo-600" />
                      <span className="text-xs font-medium text-muted-foreground">Avg Productivity</span>
                    </div>
                    <div className="w-24">
                      <Progress value={row.productivity} className="h-1.5" />
                    </div>
                    <span className="text-xs font-bold text-foreground">{row.productivity}%</span>
                  </div>

                  <div className="text-center min-w-[50px]">
                    <p className="text-base font-bold text-foreground">{row.tasksCompleted}</p>
                    <p className="text-xs text-muted-foreground">Tasks</p>
                  </div>

                  <div className="text-center min-w-[50px]">
                    <p className="text-base font-bold text-foreground">{row.workHours}h</p>
                    <p className="text-xs text-muted-foreground">Work hrs</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default EmployeePerformanceSection;

