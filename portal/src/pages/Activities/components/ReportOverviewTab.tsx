import { Badge } from "@/components/ui/badge";
import { useCurrency } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Mail, MessageSquare, Phone, FileText, User } from "lucide-react";
import { ActivityReport } from "../types";
import { cn } from "@/lib/utils";
import { ReportInfoCard } from "./ReportInfoCard";

interface ReportOverviewTabProps {
  report: ActivityReport;
}

const getTaskStatusColor = (status?: string) => {
  switch (status) {
    case "completed":
      return "bg-green-100 text-green-800";
    case "partially_completed":
      return "bg-yellow-100 text-yellow-800";
    case "to_be_invoiced":
      return "bg-indigo-100 text-indigo-800";
    case "repeat_visit":
      return "bg-purple-100 text-purple-800";
    default:
      return "bg-muted text-foreground";
  }
};

export function ReportOverviewTab({ report }: ReportOverviewTabProps) {
  // Tenant currency from the shared company profile (was a hardcoded "$").
  const { format: formatMoney } = useCurrency();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Main Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Customer Information */}
          <ReportInfoCard title="Customer Information">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground">
                    Customer Name & Address
                  </label>
                  <p className="text-sm mt-1">{report.customerName}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {report.customerAddress}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Location</label>
                  <p className="text-sm mt-1">{report.location}</p>
                </div>
              </div>
            </div>
          </ReportInfoCard>

          {/* Support & Task Details */}
          <ReportInfoCard title="Support & Task Details">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground">
                    Support Type
                  </label>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {report.supportTypes.map((type) => (
                      <Badge
                        key={type}
                        variant="secondary"
                        className="capitalize text-[11px]"
                      >
                        {type}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Task Type</label>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {report.taskTypes.map((type) => (
                      <Badge
                        key={type}
                        variant="outline"
                        className="capitalize text-[11px]"
                      >
                        {type.replace("_", " ")}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground">Date</label>
                  <p className="text-sm mt-1">{report.date}</p>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Start Time</label>
                  <p className="text-sm mt-1">{report.startTime}</p>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Finish Time</label>
                  <p className="text-sm mt-1">{report.finishTime}</p>
                </div>
              </div>
            </div>
          </ReportInfoCard>

          {/* Reported Information */}
          <ReportInfoCard title="Reported Information">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted-foreground">Reported Date</label>
                <p className="text-sm mt-1">{report.reportedDate}</p>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Reported Time</label>
                <p className="text-sm mt-1">{report.reportedTime}</p>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Requester</label>
                <p className="text-sm mt-1">{report.requester}</p>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Location</label>
                <p className="text-sm mt-1">{report.location}</p>
              </div>
            </div>
          </ReportInfoCard>

          {/* Assignment Summary */}
          <ReportInfoCard title="Assignment Summary">
            <p className="text-xs text-muted-foreground whitespace-pre-wrap">
              {report.summary}
            </p>
          </ReportInfoCard>

          {/* Task Performed */}
          {report.taskPerformed && (
            <ReportInfoCard title="Task Performed">
              <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                {report.taskPerformed}
              </p>
            </ReportInfoCard>
          )}

          {/* Customer Remarks */}
          {report.customerRemarks && (
            <ReportInfoCard title="Customer Remarks">
              <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                {report.customerRemarks}
              </p>
            </ReportInfoCard>
          )}
        </div>

        {/* Right Column - Status & Additional Info */}
        <div className="space-y-6">
          {/* Task Status */}
          <ReportInfoCard title="Task Status">
            <div className="space-y-4">
              {report.taskStatus && (
                <div>
                  <Badge
                    className={cn(
                      "capitalize text-[11px]",
                      getTaskStatusColor(report.taskStatus)
                    )}
                  >
                    {report.taskStatus.replace("_", " ")}
                  </Badge>
                </div>
              )}
              {report.invoiceAmount !== undefined && (
                <div>
                  <label className="text-xs text-muted-foreground">
                    Invoice Amount
                  </label>
                  <p className="text-sm font-semibold mt-1">
                    {formatMoney(report.invoiceAmount)}
                  </p>
                </div>
              )}
              {report.activityDetailsRefNo && (
                <div>
                  <label className="text-xs text-muted-foreground">
                    Activity Details Ref. No.
                  </label>
                  <p className="text-sm mt-1">{report.activityDetailsRefNo}</p>
                </div>
              )}
            </div>
          </ReportInfoCard>

          {/* Payment Status */}
          {report.paymentStatus && (
            <ReportInfoCard title="Payment Status">
              <div className="space-y-4">
                <div>
                  <Badge
                    className={cn(
                      "capitalize text-[11px]",
                      report.paymentStatus === "paid"
                        ? "bg-green-100 text-green-800"
                        : report.paymentStatus === "partial"
                        ? "bg-yellow-100 text-yellow-800"
                        : "bg-red-100 text-red-800"
                    )}
                  >
                    {report.paymentStatus}
                  </Badge>
                </div>
                {report.paymentAmount !== undefined && (
                  <div>
                    <label className="text-xs text-muted-foreground">Amount</label>
                    <p className="text-sm font-semibold mt-1">
                      {formatMoney(report.paymentAmount)}
                    </p>
                  </div>
                )}
                {report.paymentRemarks && (
                  <div>
                    <label className="text-xs text-muted-foreground">Remarks</label>
                    <p className="text-sm mt-1">{report.paymentRemarks}</p>
                  </div>
                )}
              </div>
            </ReportInfoCard>
          )}

          {/* Assignment */}
          {report.assigneeName && (
            <ReportInfoCard title="Assigned To">
              <div className="flex items-center gap-2">
                <User className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-sm">{report.assigneeName}</span>
              </div>
            </ReportInfoCard>
          )}

          {/* Quick Actions */}
          <ReportInfoCard title="Quick Actions">
            <div className="space-y-2">
              <Button variant="outline" className="w-full justify-start" size="sm">
                <Mail className="h-4 w-4 mr-2" />
                Send Email
              </Button>
              <Button variant="outline" className="w-full justify-start" size="sm">
                <MessageSquare className="h-4 w-4 mr-2" />
                Add Note
              </Button>
              <Button variant="outline" className="w-full justify-start" size="sm">
                <Phone className="h-4 w-4 mr-2" />
                Call Customer
              </Button>
              <Button variant="outline" className="w-full justify-start" size="sm">
                <FileText className="h-4 w-4 mr-2" />
                Add Attachment
              </Button>
            </div>
          </ReportInfoCard>
        </div>
      </div>

      {/* Signatures */}
      {(report.engineerSignature ||
        report.customerSignature ||
        report.deptHeadSignature ||
        report.managerSignature) && (
        <ReportInfoCard title="Signatures">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {report.engineerSignature && (
              <div>
                <label className="text-xs text-muted-foreground">Engineer</label>
                <p className="text-sm mt-1">{report.engineerSignature}</p>
              </div>
            )}
            {report.customerSignature && (
              <div>
                <label className="text-xs text-muted-foreground">Customer</label>
                <p className="text-sm mt-1">{report.customerSignature}</p>
              </div>
            )}
            {report.deptHeadSignature && (
              <div>
                <label className="text-xs text-muted-foreground">Dept Head</label>
                <p className="text-sm mt-1">{report.deptHeadSignature}</p>
              </div>
            )}
            {report.managerSignature && (
              <div>
                <label className="text-xs text-muted-foreground">Manager</label>
                <p className="text-sm mt-1">{report.managerSignature}</p>
              </div>
            )}
          </div>
        </ReportInfoCard>
      )}
    </div>
  );
}

