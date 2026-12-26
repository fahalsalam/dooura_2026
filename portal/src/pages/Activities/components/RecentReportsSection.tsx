import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ActivityReport } from "../types";
import { cn } from "@/lib/utils";
import { Calendar, Clock, User } from "lucide-react";

interface RecentReportsSectionProps {
  recentReports: ActivityReport[];
  onViewReport?: (report: ActivityReport) => void;
}

const statusStyles: Record<string, string> = {
  open: "bg-amber-100 text-amber-800 border-none",
  "in-progress": "bg-indigo-100 text-indigo-800 border-none",
  closed: "bg-emerald-100 text-emerald-800 border-none",
};

export function RecentReportsSection({
  recentReports,
  onViewReport,
}: RecentReportsSectionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5 }}
    >
      <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold text-foreground">
            Recent Activity Reports
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentReports.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No recent reports
              </p>
            ) : (
              recentReports.map((report) => (
                <div
                  key={report.id}
                  onClick={() => onViewReport?.(report)}
                  className="p-3 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="text-sm font-semibold text-foreground truncate">
                          {report.customerName}
                        </h4>
                        {report.status && (
                          <Badge
                            variant="secondary"
                            className={cn(
                              "text-[10px] capitalize",
                              statusStyles[report.status] ?? ""
                            )}
                          >
                            {report.status.replace("-", " ")}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
                        {report.summary}
                      </p>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          <span>{report.date}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          <span>
                            {report.startTime || "--:--"} - {report.finishTime || "--:--"}
                          </span>
                        </div>
                        {report.assigneeName && (
                          <div className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            <span>{report.assigneeName}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

