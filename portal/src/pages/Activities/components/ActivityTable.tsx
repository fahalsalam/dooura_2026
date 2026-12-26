import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ActivityReport } from "../types";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MoreVertical, Plus } from "lucide-react";

interface ActivityTableProps {
  reports: ActivityReport[];
  assignees: Array<{ id: string; name: string }>;
  onAssign?: (
    reportId: number,
    assigneeId: string,
    assigneeName: string
  ) => void;
  onEdit?: (report: ActivityReport) => void;
  onView?: (report: ActivityReport) => void;
}

const statusStyles: Record<string, string> = {
  open: "bg-amber-100 text-amber-800 border-none",
  "in-progress": "bg-indigo-100 text-indigo-800 border-none",
  closed: "bg-emerald-100 text-emerald-800 border-none",
};

export function ActivityTable({
  reports,
  assignees,
  onAssign,
  onEdit,
  onView,
}: ActivityTableProps) {
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="overflow-auto  rounded-t-lg">
      <Table>
        <TableHeader className="bg-slate-100 rounded-t-lg overflow-hidden">
          <TableRow className="text-xs uppercase tracking-wide text-muted-foreground">
            <TableHead>Customer</TableHead>
            <TableHead>Requester</TableHead>
            <TableHead>Support</TableHead>
            <TableHead>Task Type</TableHead>
            <TableHead>Date / Time</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Assigned To</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {reports.map((report) => (
            <TableRow
              key={report.id}
              className="cursor-pointer hover:bg-muted/50"
              onClick={() => onView?.(report)}
            >
              <TableCell className="align-top">
                <div className="font-medium text-sm">{report.customerName}</div>
                <div className="text-xs text-muted-foreground line-clamp-2">
                  {report.customerAddress}
                </div>
              </TableCell>
              <TableCell className="align-top">
                <div className="text-sm">{report.requester || "—"}</div>
                <div className="text-xs text-muted-foreground">
                  {report.location || "—"}
                </div>
              </TableCell>
              <TableCell className="align-top">
                <div className="flex flex-wrap gap-1">
                  {report.supportTypes.length === 0 ? (
                    <Badge variant="outline" className="text-[11px]">
                      None
                    </Badge>
                  ) : (
                    report.supportTypes.map((type) => (
                      <Badge
                        key={type}
                        variant="secondary"
                        className="text-[11px]"
                      >
                        {type.replace("_", " ")}
                      </Badge>
                    ))
                  )}
                </div>
              </TableCell>
              <TableCell className="align-top">
                <div className="flex flex-wrap gap-1">
                  {report.taskTypes.length === 0 ? (
                    <Badge variant="outline" className="text-[11px]">
                      None
                    </Badge>
                  ) : (
                    report.taskTypes.map((type) => (
                      <Badge
                        key={type}
                        variant="outline"
                        className="text-[11px]"
                      >
                        {type.replace("_", " ")}
                      </Badge>
                    ))
                  )}
                </div>
              </TableCell>
              <TableCell className="align-top text-sm text-muted-foreground">
                <div>
                  {report.date} • {report.startTime || "--:--"} -{" "}
                  {report.finishTime || "--:--"}
                </div>
                <div className="text-[11px]">
                  Reported {report.reportedDate || report.date} at{" "}
                  {report.reportedTime || "--:--"}
                </div>
              </TableCell>
              <TableCell className="align-top">
                {report.status ? (
                  <Badge
                    variant="secondary"
                    className={cn(
                      "text-[11px] capitalize",
                      statusStyles[report.status] ?? ""
                    )}
                  >
                    {report.status.replace("-", " ")}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[11px]">
                    —
                  </Badge>
                )}
              </TableCell>
              <TableCell
                className="align-top"
                onClick={(e) => e.stopPropagation()}
              >
                {report.assigneeName ? (
                  <div className="flex items-center gap-2">
                    <Avatar className="h-7 w-7">
                      <AvatarImage src={undefined} />
                      <AvatarFallback className="text-[10px] bg-muted text-muted-foreground">
                        {getInitials(report.assigneeName)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-xs text-muted-foreground">
                      {report.assigneeName}
                    </span>
                  </div>
                ) : (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 hover:bg-muted"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Plus className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuLabel>Assign to</DropdownMenuLabel>
                      {assignees.map((assignee) => (
                        <DropdownMenuItem
                          key={assignee.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onAssign?.(report.id, assignee.id, assignee.name);
                          }}
                        >
                          {assignee.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </TableCell>
              <TableCell
                className="align-top text-right"
                onClick={(e) => e.stopPropagation()}
              >
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuLabel>Assign to</DropdownMenuLabel>
                    {assignees.map((assignee) => (
                      <DropdownMenuItem
                        key={assignee.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onAssign?.(report.id, assignee.id, assignee.name);
                        }}
                      >
                        {assignee.name}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit?.(report);
                      }}
                    >
                      Edit report
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}

          {reports.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={8}
                className="text-center py-10 text-muted-foreground"
              >
                No reports found for the current filters.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
