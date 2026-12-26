import { useMemo, useState, useEffect } from "react";
import {
  Activity as ActivityIcon,
  Filter,
  LayoutGrid,
  List,
  Plus,
  Search,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ActivityReport, SupportType, TaskCategory } from "./types";
import { useNavigate } from "react-router-dom";
import { ActivityCard } from "./components/ActivityCard";
import { ActivityTable } from "./components/ActivityTable";
import CreateReportDrawer from "./components/CreateReportDrawer";
import { PageHeader } from "@/components/PageHeader";

type ViewMode = "grid" | "list";

const seedReports: ActivityReport[] = [
  {
    id: 1,
    customerName: "Acme Industries",
    customerAddress: "42 Industrial Ave, Springfield",
    supportTypes: ["onsite"],
    taskTypes: ["installation", "sw"],
    date: "2025-01-04",
    startTime: "09:15",
    finishTime: "11:45",
    reportedDate: "2025-01-04",
    reportedTime: "12:00",
    requester: "Dana Scott",
    location: "Springfield HQ",
    summary:
      "Installed new client portal build, validated login and reporting modules.",
    notesText: "Pending hardware check on backup router.",
    status: "in-progress",
    ticketId: "INC-4821",
    taskPerformed:
      "Installed new client portal build version 2.4.1. Validated login functionality and reporting modules. Tested user authentication flow.",
    customerRemarks:
      "Customer satisfied with the installation. Requested additional training session.",
    taskStatus: "completed",
    invoiceAmount: 1250.0,
    paymentStatus: "pending",
    paymentAmount: 0,
    timeline: [
      {
        id: "1",
        date: "2025-01-04 09:15",
        action: "Report created",
        user: "Dana Scott",
        details: "Activity report created for Acme Industries",
      },
      {
        id: "2",
        date: "2025-01-04 09:30",
        action: "Assigned to engineer",
        user: "System",
        details: "Report assigned to Alex Carter",
      },
      {
        id: "3",
        date: "2025-01-04 11:45",
        action: "Task completed",
        user: "Alex Carter",
        details: "Installation completed successfully",
      },
    ],
    notes: [
      {
        id: "1",
        date: "2025-01-04 10:00",
        content: "Started installation process. All prerequisites met.",
        user: "Alex Carter",
      },
      {
        id: "2",
        date: "2025-01-04 11:30",
        content:
          "Installation successful. Customer verified all features working.",
        user: "Alex Carter",
      },
    ],
    attachments: [
      {
        id: "1",
        name: "installation_log.pdf",
        url: "#",
        uploadedAt: "2025-01-04 11:50",
        uploadedBy: "Alex Carter",
      },
    ],
    emails: [
      {
        id: "1",
        subject: "Installation Complete - Acme Industries",
        from: "alex.carter@company.com",
        to: "dana.scott@acme.com",
        date: "2025-01-04 12:00",
        body: "Dear Dana, The installation has been completed successfully. Please find the installation log attached.",
      },
    ],
  },
  {
    id: 2,
    customerName: "Blue Ocean Retail",
    customerAddress: "19 Seaside Rd, Bayview",
    supportTypes: ["remote", "telephone"],
    taskTypes: ["demo", "client_meeting"],
    date: "2025-01-05",
    startTime: "14:00",
    finishTime: "15:30",
    reportedDate: "2025-01-05",
    reportedTime: "15:45",
    requester: "Alex Morgan",
    location: "Remote",
    summary:
      "Product demo for POS upgrade, captured feedback and requested SKU export.",
    status: "open",
  },
  {
    id: 3,
    customerName: "Northwind Traders",
    customerAddress: "77 Market St, Central City",
    supportTypes: ["onsite", "remote"],
    taskTypes: ["amc", "hw"],
    date: "2025-01-03",
    startTime: "10:30",
    finishTime: "13:00",
    reportedDate: "2025-01-03",
    reportedTime: "13:15",
    requester: "Priya Nair",
    location: "Central City",
    summary:
      "Quarterly AMC visit, replaced failing HDD in backup server and verified RAID rebuild.",
    status: "closed",
    ticketId: "AMC-204",
  },
];

export default function ActivitiesPage() {
  const navigate = useNavigate();
  const [reports, setReports] = useState<ActivityReport[]>(seedReports);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [searchTerm, setSearchTerm] = useState("");
  const [supportFilter, setSupportFilter] = useState<SupportType | "all">(
    "all"
  );
  const [taskFilter, setTaskFilter] = useState<TaskCategory | "all">("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "open" | "in-progress" | "closed"
  >("all");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const assignees = [
    { id: "emp-1", name: "Alex Carter" },
    { id: "emp-2", name: "Maria Gomez" },
    { id: "emp-3", name: "Priya Nair" },
    { id: "emp-4", name: "Jordan Smith" },
  ];

  const filteredReports = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return reports.filter((report) => {
      const matchesTerm =
        term.length === 0 ||
        report.customerName.toLowerCase().includes(term) ||
        report.requester.toLowerCase().includes(term) ||
        report.location.toLowerCase().includes(term) ||
        report.summary.toLowerCase().includes(term) ||
        (report.ticketId ?? "").toLowerCase().includes(term);

      const matchesSupport =
        supportFilter === "all" || report.supportTypes.includes(supportFilter);

      const matchesTask =
        taskFilter === "all" || report.taskTypes.includes(taskFilter);

      const matchesStatus =
        statusFilter === "all" || report.status === statusFilter;

      return matchesTerm && matchesSupport && matchesTask && matchesStatus;
    });
  }, [reports, searchTerm, supportFilter, taskFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = reports.length;
    const open = reports.filter((r) => r.status === "open").length;
    const inProgress = reports.filter((r) => r.status === "in-progress").length;
    const closed = reports.filter((r) => r.status === "closed").length;
    return { total, open, inProgress, closed };
  }, [reports]);

  const supportFilters: Array<{ id: SupportType | "all"; label: string }> = [
    { id: "all", label: "All support" },
    { id: "onsite", label: "Onsite" },
    { id: "remote", label: "Remote" },
    { id: "telephone", label: "Telephone" },
    { id: "email", label: "Email" },
    { id: "other", label: "Other" },
  ];

  const taskFilters: Array<{ id: TaskCategory | "all"; label: string }> = [
    { id: "all", label: "All tasks" },
    { id: "amc", label: "AMC" },
    { id: "callout", label: "Call Out" },
    { id: "demo", label: "Demo" },
    { id: "client_meeting", label: "Client Meeting" },
    { id: "installation", label: "Installation" },
    { id: "sw", label: "SW" },
    { id: "hw", label: "HW" },
    { id: "other", label: "Other" },
  ];

  const handleCreateReport = (report: Omit<ActivityReport, "id">) => {
    setReports((prev) => [
      ...prev,
      { ...report, id: Date.now(), status: report.status ?? "open" },
    ]);
  };

  const handleAssign = (
    reportId: number,
    assigneeId: string,
    assigneeName: string
  ) => {
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId ? { ...r, assigneeId, assigneeName } : r
      )
    );
  };

  const handleEdit = (report: ActivityReport) => {
    // Placeholder: wire to edit dialog if needed
    console.log("Edit report", report.id);
  };

  const handleViewReport = (report: ActivityReport) => {
    // Store report in localStorage temporarily for the details page
    // In a real app, this would be fetched via API using the report ID
    const allReports = JSON.parse(
      localStorage.getItem("activityReports") || "[]"
    );
    const updatedReports = allReports.filter(
      (r: ActivityReport) => r.id !== report.id
    );
    updatedReports.push(report);
    localStorage.setItem("activityReports", JSON.stringify(updatedReports));
    navigate(`/app/activities/${report.id}`);
  };

  const EmptyState = () => (
    <div className="flex flex-col items-center justify-center text-center h-full gap-3 text-muted-foreground py-16">
      <ActivityIcon className="h-8 w-8" />
      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">No reports found</p>
        <p className="text-sm">
          Try adjusting filters or add a new activity report.
        </p>
      </div>
      <Button onClick={() => setCreateDialogOpen(true)} className="mt-2">
        <Plus className="h-4 w-4 mr-2" />
        Add report
      </Button>
    </div>
  );

  // Store reports in localStorage for the details page to access
  useEffect(() => {
    localStorage.setItem("activityReports", JSON.stringify(reports));
  }, [reports]);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-white">
      <PageHeader
        title="Activity Reports"
        description="Field and support activity logs"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/app/activities/dashboard")}
              className="h-8 gap-2 px-3"
            >
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </Button>
            <div className="flex items-center rounded-md bg-muted/30 p-1">
              <Button
                variant={viewMode === "list" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setViewMode("list")}
                className="h-8 gap-2 rounded-sm px-3"
              >
                <List className="h-4 w-4" />
                <span className="hidden sm:inline">List</span>
              </Button>
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setViewMode("grid")}
                className="h-8 gap-2 rounded-sm px-3"
              >
                <LayoutGrid className="h-4 w-4" />
                <span className="hidden sm:inline">Grid</span>
              </Button>
            </div>
            <Button
              onClick={() => setCreateDialogOpen(true)}
              className="h-9 gap-2 text-xs"
            >
              <Plus className="h-4 w-4" /> Add report
            </Button>
          </div>
        }
      />

      <div className="space-y-3 px-6 pb-2">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <Select
              value={supportFilter}
              onValueChange={(v) => setSupportFilter(v as SupportType | "all")}
            >
              <SelectTrigger className="w-[180px] h-9">
                <SelectValue placeholder="Support type" />
              </SelectTrigger>
              <SelectContent>
                {supportFilters.map((filter) => (
                  <SelectItem key={filter.id} value={filter.id}>
                    {filter.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={taskFilter}
              onValueChange={(v) => setTaskFilter(v as TaskCategory | "all")}
            >
              <SelectTrigger className="w-[180px] h-9">
                <SelectValue placeholder="Task type" />
              </SelectTrigger>
              <SelectContent>
                {taskFilters.map((filter) => (
                  <SelectItem key={filter.id} value={filter.id}>
                    {filter.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search reports"
                className="search-field pl-9 w-[250px] bg-background border-input focus-visible:ring-indigo-600"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button
              variant="outline"
              className="gap-2 text-muted-foreground hover:text-foreground"
            >
              <Filter className="h-4 w-4" /> Filters
            </Button>
          </div>
        </div>
        <div className="flex items-center translate-y-3 gap-1 overflow-x-auto pb-1 scrollbar-hide mask-linear-fade">
          <div className="flex items-center -translate-y-2 justify-center pl-1">
            <Checkbox className="h-4 w-4 rounded-sm border-muted-foreground/50 data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600" />
          </div>
          {[
            { id: "all", label: "All", count: stats.total },
            { id: "open", label: "Open", count: stats.open },
            {
              id: "in-progress",
              label: "In Progress",
              count: stats.inProgress,
            },
            { id: "closed", label: "Closed", count: stats.closed },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() =>
                  setStatusFilter(
                    tab.id as "all" | "open" | "in-progress" | "closed"
                  )
                }
                className={cn(
                  "flex items-center gap-2 pb-3 border-b-2 transition-colors whitespace-nowrap px-2 text-xs font-medium min-w-fit",
                  active
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-full text-xs",
                    active
                      ? "bg-indigo-100 text-indigo-700"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="py-2" />

      <div className="flex-1 overflow-hidden px-4 pb-4">
        <div className="h-full bg-card rounded-xl  flex flex-col">
          <div className="flex-1 overflow-hidden ">
            {filteredReports.length === 0 ? (
              <EmptyState />
            ) : viewMode === "grid" ? (
              <div className="h-full overflow-y-auto pr-1 pb-10">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {filteredReports.map((report) => (
                    <ActivityCard
                      key={report.id}
                      report={report}
                      onClick={handleViewReport}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-full overflow-hidden">
                <ActivityTable
                  reports={filteredReports}
                  assignees={assignees}
                  onAssign={handleAssign}
                  onEdit={handleEdit}
                  onView={handleViewReport}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <CreateReportDrawer
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onSave={handleCreateReport}
        assignees={assignees}
      />
    </div>
  );
}
