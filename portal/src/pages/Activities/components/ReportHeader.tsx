import { ArrowLeft, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ActivityReport } from "../types";
import { cn } from "@/lib/utils";

interface ReportHeaderProps {
  report: ActivityReport;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onBack: () => void;
  onEdit?: (report: ActivityReport) => void;
}

const getStatusColor = (status?: string) => {
  switch (status) {
    case "open":
      return "bg-amber-100 text-amber-800";
    case "in-progress":
      return "bg-indigo-100 text-indigo-800";
    case "closed":
      return "bg-emerald-100 text-emerald-800";
    default:
      return "bg-muted text-foreground";
  }
};

export function ReportHeader({
  report,
  activeTab,
  onTabChange,
  onBack,
  onEdit,
}: ReportHeaderProps) {
  return (
    <div className="border-b bg-card px-6 pb-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-sm font-semibold">{report.customerName}</h1>
            <p className="text-xs text-muted-foreground">
              {report.ticketId ? `Ref: ${report.ticketId}` : "Activity Report"}
            </p>
          </div>
          {report.status && (
            <Badge className={cn("capitalize", getStatusColor(report.status))}>
              {report.status.replace("-", " ")}
            </Badge>
          )}
        </div>
        {onEdit && (
          <Button variant="outline" onClick={() => onEdit(report)}>
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </Button>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={onTabChange} className="mt-4">
        <TabsList className="grid w-full max-w-md grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
          <TabsTrigger value="attachments">Attachments</TabsTrigger>
          <TabsTrigger value="emails">Emails</TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
