import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Building2,
  Calendar,
  Clock,
  MapPin,
  PhoneCall,
  Info,
} from "lucide-react";
import { ActivityReport } from "../types";
import { cn } from "@/lib/utils";

interface ActivityCardProps {
  report: ActivityReport;
  onView?: (report: ActivityReport) => void;
  onClick?: (report: ActivityReport) => void;
}

const statusStyles: Record<string, string> = {
  open: "bg-amber-100 text-amber-800 border-none",
  "in-progress": "bg-indigo-100 text-indigo-800 border-none",
  closed: "bg-emerald-100 text-emerald-800 border-none",
};

export function ActivityCard({ report, onView, onClick }: ActivityCardProps) {
  const supportTags = report.supportTypes.map((s) => s.replace("_", " "));
  const taskTags = report.taskTypes.map((t) => t.replace("_", " "));

  return (
    <Card
      className="h-full shadow-sm hover:shadow-md transition-shadow duration-200 cursor-pointer"
      onClick={() => onClick?.(report)}
    >
      <CardHeader className="pb-3 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-semibold leading-tight line-clamp-2">
            {report.customerName}
          </div>
          {report.status && (
            <Badge
              variant="secondary"
              className={cn(
                "text-[11px] capitalize",
                statusStyles[report.status] ?? ""
              )}
            >
              {report.status.replace("-", " ")}
            </Badge>
          )}
        </div>
        <div className="text-xs text-muted-foreground line-clamp-2">
          {report.customerAddress || "—"}
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Calendar className="h-3.5 w-3.5" />
          <span>
            {report.date} • {report.startTime || "--:--"} -{" "}
            {report.finishTime || "--:--"}
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          <span>
            Reported {report.reportedDate || report.date} at{" "}
            {report.reportedTime || "--:--"}
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Building2 className="h-3.5 w-3.5" />
          <span className="truncate">{report.requester || "Requester"}</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" />
          <span className="truncate">{report.location || "Location"}</span>
        </div>
        {report.ticketId && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Info className="h-3.5 w-3.5" />
            <span className="truncate">Ref: {report.ticketId}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
