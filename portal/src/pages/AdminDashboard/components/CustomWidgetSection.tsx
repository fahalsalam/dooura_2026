import { motion } from "framer-motion";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { FolderKanban, Wallet, Users } from "lucide-react";

export type CustomWidgetKind = "costAnalysis" | "projectDetails" | "budgetSummary" | "resourceOverview";

const WIDGET_CONFIG: Record<
  CustomWidgetKind,
  { title: string; description: string; icon: typeof Wallet; rows: { label: string; value: string; change?: string }[] }
> = {
  costAnalysis: {
    title: "Cost Analysis",
    description: "Breakdown of project and operational costs",
    icon: Wallet,
    rows: [
      { label: "Labour", value: "$42,500", change: "+8%" },
      { label: "Materials", value: "$18,200", change: "-2%" },
      { label: "Overhead", value: "$9,100", change: "0%" },
      { label: "External services", value: "$5,400", change: "+12%" },
      { label: "Total", value: "$75,200", change: "+5%" },
    ],
  },
  projectDetails: {
    title: "Project Details",
    description: "Overview of active and completed projects",
    icon: FolderKanban,
    rows: [
      { label: "Active projects", value: "12", change: "+2" },
      { label: "Completed this month", value: "4", change: "" },
      { label: "On hold", value: "2", change: "-1" },
      { label: "Total tasks", value: "156", change: "+18" },
      { label: "Due this week", value: "23", change: "" },
    ],
  },
  budgetSummary: {
    title: "Budget Summary",
    description: "Planned vs actual spend",
    icon: Wallet,
    rows: [
      { label: "Planned budget", value: "$120,000", change: "" },
      { label: "Spent to date", value: "$75,200", change: "" },
      { label: "Remaining", value: "$44,800", change: "" },
      { label: "Utilization", value: "63%", change: "+3%" },
    ],
  },
  resourceOverview: {
    title: "Resource Overview",
    description: "Capacity and allocation by team",
    icon: Users,
    rows: [
      { label: "Engineering", value: "85%", change: "12/14" },
      { label: "Design", value: "70%", change: "4/6" },
      { label: "Operations", value: "60%", change: "3/5" },
      { label: "Total allocated", value: "78%", change: "19/25" },
    ],
  },
};

interface CustomWidgetSectionProps {
  kind: CustomWidgetKind;
}

export function CustomWidgetSection({ kind }: CustomWidgetSectionProps) {
  const config = WIDGET_CONFIG[kind];
  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-muted/50">
              <Icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                {config.title}
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                {config.description}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-0">
          <div className="rounded-lg border border-border bg-card overflow-hidden">
            {config.rows.map((row, index) => (
              <div
                key={row.label}
                className={`flex items-center justify-between px-3 py-2.5 text-sm ${
                  index < config.rows.length - 1 ? "border-b border-border/50" : ""
                }`}
              >
                <span className="text-muted-foreground">{row.label}</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">{row.value}</span>
                  {row.change && (
                    <span
                      className={
                        row.change.startsWith("+")
                          ? "text-xs font-medium text-green-600"
                          : row.change.startsWith("-")
                            ? "text-xs font-medium text-red-600"
                            : "text-xs text-muted-foreground"
                      }
                    >
                      {row.change}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default CustomWidgetSection;
