import { Clock, LogOut, AlertCircle, TrendingDown, BarChart3 } from "lucide-react";
import { motion } from "framer-motion";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { CheckInOutInfo } from "../types";

interface Props {
  info: CheckInOutInfo;
}

const ATTENDANCE_METRICS = [
  {
    label: "Check-ins",
    icon: Clock,
    valueKey: "totalCheckIns",
    color: "bg-indigo-100",
    iconColor: "text-indigo-600",
  },
  {
    label: "Check-outs",
    icon: LogOut,
    valueKey: "totalCheckOuts",
    color: "bg-green-100",
    iconColor: "text-green-600",
  },
  {
    label: "Late Arrivals",
    icon: AlertCircle,
    valueKey: "lateArrivals",
    color: "bg-orange-100",
    iconColor: "text-orange-600",
  },
  {
    label: "Early Exits",
    icon: TrendingDown,
    valueKey: "earlyDepartures",
    color: "bg-red-100",
    iconColor: "text-red-600",
  },
] as const;

export function AttendanceOverview({ info }: Props) {
  return (
    <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-bold text-foreground">
          Check-in & Check-out
        </CardTitle>
        <CardDescription className="text-xs text-muted-foreground">
          Employee attendance and work hours tracking
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {ATTENDANCE_METRICS.map(({ label, icon: Icon, valueKey, color, iconColor }, index) => (
            <motion.div
              key={valueKey}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              className="flex flex-col gap-2 p-3 bg-card border border-border rounded-lg hover:shadow-sm transition-all duration-200"
            >
              <div className="flex items-center justify-between">
                <div className={`p-1.5 ${color} rounded-lg`}>
                  <Icon className={`h-3.5 w-3.5 ${iconColor}`} />
                </div>
                <span className="text-xl font-bold text-foreground">{info[valueKey]}</span>
              </div>
              <span className="text-xs font-medium text-muted-foreground">{label}</span>
            </motion.div>
          ))}
        </div>

        <Separator className="my-2" />

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="space-y-3"
        >
          <div className="flex items-center justify-between p-3 bg-gradient-to-r from-indigo-50 to-white rounded-lg border border-indigo-100">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-indigo-100 rounded-lg">
                <BarChart3 className="h-3.5 w-3.5 text-indigo-600" />
              </div>
              <span className="text-xs font-semibold text-foreground">
                Avg Work Hours
              </span>
            </div>
            <span className="text-base font-bold text-foreground">
              {info.averageWorkHours}h
            </span>
          </div>

          <div className="space-y-2 p-3 bg-card border border-border rounded-lg">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">On-time Rate</span>
              <span className="text-sm font-bold text-foreground">{info.onTimeRate}%</span>
            </div>
            <Progress value={info.onTimeRate} className="h-2" />
            <p className="text-xs text-muted-foreground">
              {info.onTimeRate >= 90 ? "Excellent attendance!" : info.onTimeRate >= 75 ? "Good performance" : "Needs improvement"}
            </p>
          </div>
        </motion.div>
      </CardContent>
    </Card>
  );
}

export default AttendanceOverview;

