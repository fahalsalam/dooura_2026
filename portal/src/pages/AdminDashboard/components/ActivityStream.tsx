import { motion } from "framer-motion";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ActivityEvent } from "../types";
import {
  Briefcase,
  ClipboardCheck,
  UserCheck,
  Server,
  BellRing,
} from "lucide-react";

interface ActivityStreamProps {
  activities: ActivityEvent[];
}

const ICON_MAP = {
  project: Briefcase,
  task: ClipboardCheck,
  checkin: UserCheck,
  system: Server,
  general: BellRing,
} as const;

const ICON_COLORS = {
  project: { bg: "bg-violet-100", icon: "text-violet-600" },
  task: { bg: "bg-indigo-100", icon: "text-indigo-600" },
  checkin: { bg: "bg-green-100", icon: "text-green-600" },
  system: { bg: "bg-muted", icon: "text-muted-foreground" },
  general: { bg: "bg-orange-100", icon: "text-orange-600" },
} as const;

const STATUS_BADGE_STYLES: Record<
  NonNullable<ActivityEvent["status"]>,
  string
> = {
  success: "bg-emerald-100 text-emerald-700 border-emerald-200",
  warning: "bg-amber-100 text-amber-700 border-amber-200",
  info: "bg-indigo-100 text-indigo-700 border-indigo-200",
};

export function ActivityStream({ activities }: ActivityStreamProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
    >
      <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Recent Activity
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Latest actions across projects, tasks, and attendance
              </CardDescription>
            </div>
            <Badge variant="outline" className="text-xs font-semibold">
              {activities.length} updates
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {activities.map((activity, index) => {
            const Icon = ICON_MAP[activity.type] ?? ICON_MAP.general;
            const colors = ICON_COLORS[activity.type] ?? ICON_COLORS.general;

            return (
              <motion.div
                key={activity.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="flex items-start gap-3 rounded-lg border border-border bg-card p-3 hover:bg-muted/50 transition-colors duration-200"
              >
                <div className={`rounded-lg ${colors.bg} p-2 shrink-0`}>
                  <Icon className={`h-3.5 w-3.5 ${colors.icon}`} />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-sm text-foreground">
                      {activity.title}
                    </p>
                    {activity.status && (
                      <Badge
                        className={`${STATUS_BADGE_STYLES[activity.status]} text-xs px-2 py-0`}
                      >
                        {activity.status === "success"
                          ? "âœ“"
                          : activity.status === "warning"
                            ? "âš "
                            : "â„¹"}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-1">
                    {activity.description}
                  </p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground/80">
                    <span className="truncate">{activity.actor}</span>
                    <span className="shrink-0 ml-2">{activity.timestamp}</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default ActivityStream;

