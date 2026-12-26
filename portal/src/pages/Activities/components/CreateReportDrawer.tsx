import { useState, useEffect } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  X,
  Maximize2,
  Star,
  Search,
  Calendar,
  GripVertical,
  CheckSquare,
  MessageSquare,
  Paperclip,
  Plus,
  RotateCw,
  Circle,
  Clock,
  MapPin,
  User,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ActivityReport, SupportType, TaskCategory } from "../types";
import { toast } from "sonner";

interface CreateReportDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (report: Omit<ActivityReport, "id">) => void;
  assignees?: Array<{ id: string; name: string; avatar?: string }>;
}

interface Assignee {
  id: string;
  name: string;
  avatar?: string;
}

const SUPPORT_OPTIONS: Array<{ id: SupportType; label: string }> = [
  { id: "onsite", label: "Onsite" },
  { id: "remote", label: "Remote" },
  { id: "telephone", label: "Telephone" },
  { id: "email", label: "Email" },
  { id: "other", label: "Other" },
];

const TASK_OPTIONS: Array<{ id: TaskCategory; label: string }> = [
  { id: "amc", label: "AMC" },
  { id: "callout", label: "Call Out" },
  { id: "demo", label: "Demo" },
  { id: "client_meeting", label: "Client Meeting" },
  { id: "installation", label: "Installation" },
  { id: "sw", label: "SW" },
  { id: "hw", label: "HW" },
  { id: "other", label: "Other" },
];

const mockAssignees: Assignee[] = [
  {
    id: "emp-1",
    name: "Alex Carter",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Alex",
  },
  {
    id: "emp-2",
    name: "Maria Gomez",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Maria",
  },
  {
    id: "emp-3",
    name: "Priya Nair",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Priya",
  },
  {
    id: "emp-4",
    name: "Jordan Smith",
    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Jordan",
  },
];

type FormState = Omit<ActivityReport, "id">;

const initialState: FormState = {
  customerName: "",
  customerAddress: "",
  supportTypes: [],
  taskTypes: [],
  date: "",
  startTime: "",
  finishTime: "",
  reportedDate: "",
  reportedTime: "",
  requester: "",
  location: "",
  summary: "",
  notesText: "",
  status: "open",
  ticketId: "",
};

export default function CreateReportDrawer({
  open,
  onOpenChange,
  onSave,
  assignees = mockAssignees,
}: CreateReportDrawerProps) {
  const [form, setForm] = useState<FormState>(initialState);
  const [isCompleted, setIsCompleted] = useState(false);
  const [selectedAssignees, setSelectedAssignees] = useState<Assignee[]>([]);
  const [assigneeSearch, setAssigneeSearch] = useState("");
  const [taskDate, setTaskDate] = useState<Date | undefined>(new Date());
  const [reportedDate, setReportedDate] = useState<Date | undefined>(new Date());
  const [isTaskCalendarOpen, setIsTaskCalendarOpen] = useState(false);
  const [isReportedCalendarOpen, setIsReportedCalendarOpen] = useState(false);
  const [status, setStatus] = useState("open");
  const [activeTab, setActiveTab] = useState("details");

  useEffect(() => {
    if (!open) {
      setForm(initialState);
      setSelectedAssignees([]);
      setIsCompleted(false);
      setStatus("open");
      setTaskDate(new Date());
      setReportedDate(new Date());
    }
  }, [open]);

  useEffect(() => {
    if (taskDate) {
      setForm((prev) => ({
        ...prev,
        date: format(taskDate, "yyyy-MM-dd"),
      }));
    }
  }, [taskDate]);

  useEffect(() => {
    if (reportedDate) {
      setForm((prev) => ({
        ...prev,
        reportedDate: format(reportedDate, "yyyy-MM-dd"),
      }));
    }
  }, [reportedDate]);

  const filteredAssignees = assignees.filter(
    (assignee) =>
      !selectedAssignees.find((s) => s.id === assignee.id) &&
      assignee.name.toLowerCase().includes(assigneeSearch.toLowerCase())
  );

  const handleAddAssignee = (assignee: Assignee) => {
    if (!selectedAssignees.find((s) => s.id === assignee.id)) {
      setSelectedAssignees([...selectedAssignees, assignee]);
      if (selectedAssignees.length === 0) {
        setForm((prev) => ({
          ...prev,
          assigneeId: assignee.id,
          assigneeName: assignee.name,
        }));
      }
    }
    setAssigneeSearch("");
  };

  const handleRemoveAssignee = (id: string) => {
    setSelectedAssignees(selectedAssignees.filter((s) => s.id !== id));
    if (selectedAssignees.length === 1 && selectedAssignees[0].id === id) {
      setForm((prev) => ({
        ...prev,
        assigneeId: undefined,
        assigneeName: undefined,
      }));
    }
  };

  const toggleMulti = <T extends string>(
    field: "supportTypes" | "taskTypes",
    value: T
  ) => {
    setForm((prev) => {
      const current = prev[field] as unknown as T[];
      return current.includes(value)
        ? { ...prev, [field]: current.filter((v) => v !== value) }
        : { ...prev, [field]: [...current, value] };
    });
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getAvatarColor = (name: string) => {
    const colors = [
      "bg-indigo-500",
      "bg-green-500",
      "bg-purple-500",
      "bg-pink-500",
      "bg-orange-500",
      "bg-indigo-500",
    ];
    const index = name.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const handleSave = () => {
    if (!form.customerName || !form.requester || !form.summary || !form.date) {
      toast.error("Customer, requester, date and summary are required.");
      return;
    }
    if (selectedAssignees.length > 0) {
      setForm((prev) => ({
        ...prev,
        assigneeId: selectedAssignees[0].id,
        assigneeName: selectedAssignees[0].name,
      }));
    }
    onSave({ ...form, status: status as "open" | "in-progress" | "closed" });
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-[90vw] sm:w-[800px] md:w-[700px] rounded-lg p-0 flex flex-col overflow-hidden"
      >
        <div className="flex flex-col h-full overflow-hidden">
          {/* Header */}
          <div className="px-6 py-2 border-b flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <Checkbox
                checked={isCompleted}
                onCheckedChange={(checked) => setIsCompleted(checked === true)}
                className="h-4 w-4 shrink-0"
              />
              <span className="text-sm font-medium text-foreground whitespace-nowrap">
                Mark as completed
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                <Maximize2 className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                <Star className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => onOpenChange(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            <div className="px-5 py-3 space-y-4">
              {/* Title */}
              <div className="min-w-0 space-y-2">
                <Input
                  placeholder="Enter customer name"
                  value={form.customerName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, customerName: e.target.value }))
                  }
                  className="font-semibold text-base h-auto py-2 border-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 rounded-none px-0"
                />
                <Textarea
                  placeholder="Enter customer address"
                  value={form.customerAddress}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      customerAddress: e.target.value,
                    }))
                  }
                  className="text-[13px] text-muted-foreground min-h-[60px] resize-none border-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 rounded-none px-0 font-normal"
                />
              </div>

              {/* Assignees Section */}
              <div className="space-y-2 relative border rounded-xl p-3 shadow-sm bg-card">
                <label className="text-xs font-semibold text-foreground">
                  Assignees
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search for a person"
                    value={assigneeSearch}
                    onChange={(e) => setAssigneeSearch(e.target.value)}
                    className="search-field pl-9 h-10 border-indigo-500 ring-1 ring-indigo-500 rounded-lg"
                  />
                </div>
                {assigneeSearch && filteredAssignees.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 border rounded-md bg-card shadow-lg z-50">
                    {filteredAssignees.map((assignee) => (
                      <button
                        key={assignee.id}
                        onClick={() => handleAddAssignee(assignee)}
                        className="w-full px-3 py-2 hover:bg-muted flex items-center gap-3 text-left"
                      >
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={assignee.avatar} />
                          <AvatarFallback
                            className={cn("text-xs", getAvatarColor(assignee.name))}
                          >
                            {getInitials(assignee.name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium">{assignee.name}</span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedAssignees.map((assignee) => (
                    <div
                      key={assignee.id}
                      className="flex items-center gap-2 bg-muted rounded-full px-1.5 py-1 pr-2 shrink-0 max-w-full border border-border"
                    >
                      <Avatar className="h-6 w-6 shrink-0">
                        <AvatarImage src={assignee.avatar} />
                        <AvatarFallback
                          className={cn("text-[10px]", getAvatarColor(assignee.name))}
                        >
                          {getInitials(assignee.name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-[11px] font-semibold truncate text-foreground">
                        {assignee.name}
                      </span>
                      <button
                        onClick={() => handleRemoveAssignee(assignee.id)}
                        className="text-muted-foreground hover:text-muted-foreground shrink-0 ml-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Report Details */}
              <div className="space-y-4">
                {/* Support Types */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Support Type
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap gap-2">
                      {SUPPORT_OPTIONS.map((option) => (
                        <label
                          key={option.id}
                          className="flex items-center gap-2 text-xs cursor-pointer"
                        >
                          <Checkbox
                            checked={form.supportTypes.includes(option.id)}
                            onCheckedChange={() =>
                              toggleMulti("supportTypes", option.id)
                            }
                            className="h-3.5 w-3.5"
                          />
                          <span>{option.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Task Types */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Task Type
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap gap-2">
                      {TASK_OPTIONS.map((option) => (
                        <label
                          key={option.id}
                          className="flex items-center gap-2 text-xs cursor-pointer"
                        >
                          <Checkbox
                            checked={form.taskTypes.includes(option.id)}
                            onCheckedChange={() =>
                              toggleMulti("taskTypes", option.id)
                            }
                            className="h-3.5 w-3.5"
                          />
                          <span>{option.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Task Date */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Task Date
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Popover
                      open={isTaskCalendarOpen}
                      onOpenChange={setIsTaskCalendarOpen}
                    >
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-auto min-w-[200px] justify-start text-left font-normal h-9 truncate border-border bg-card hover:bg-muted"
                        >
                          <Calendar className="mr-2 h-4 w-4 shrink-0 text-muted-foreground text-xs" />
                          <span className="truncate text-xs text-foreground">
                            {taskDate
                              ? format(taskDate, "MMM dd, yyyy")
                              : "Pick a date"}
                          </span>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="w-auto p-0 z-[100] bg-card border-border shadow-lg rounded-lg"
                        align="start"
                      >
                        <CalendarComponent
                          mode="single"
                          selected={taskDate}
                          onSelect={setTaskDate}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                {/* Reported Date */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Reported Date
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Popover
                      open={isReportedCalendarOpen}
                      onOpenChange={setIsReportedCalendarOpen}
                    >
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-auto min-w-[200px] justify-start text-left font-normal h-9 truncate border-border bg-card hover:bg-muted"
                        >
                          <Calendar className="mr-2 h-4 w-4 shrink-0 text-muted-foreground text-xs" />
                          <span className="truncate text-xs text-foreground">
                            {reportedDate
                              ? format(reportedDate, "MMM dd, yyyy")
                              : "Pick a date"}
                          </span>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="w-auto p-0 z-[100] bg-card border-border shadow-lg rounded-lg"
                        align="start"
                      >
                        <CalendarComponent
                          mode="single"
                          selected={reportedDate}
                          onSelect={setReportedDate}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                {/* Times */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Times
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0 flex gap-2">
                    <Input
                      type="time"
                      value={form.startTime}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, startTime: e.target.value }))
                      }
                      className="h-9 text-xs"
                      placeholder="Start"
                    />
                    <Input
                      type="time"
                      value={form.finishTime}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, finishTime: e.target.value }))
                      }
                      className="h-9 text-xs"
                      placeholder="Finish"
                    />
                    <Input
                      type="time"
                      value={form.reportedTime}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, reportedTime: e.target.value }))
                      }
                      className="h-9 text-xs"
                      placeholder="Reported"
                    />
                  </div>
                </div>

                {/* Requester */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Requester
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Input
                      value={form.requester}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, requester: e.target.value }))
                      }
                      placeholder="Requester name"
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                {/* Location */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Location
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Input
                      value={form.location}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, location: e.target.value }))
                      }
                      placeholder="City, site or remote"
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                {/* Ticket ID */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Ticket ID
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Input
                      value={form.ticketId || ""}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, ticketId: e.target.value }))
                      }
                      placeholder="Optional reference id"
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                {/* Status */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Status
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Select value={status} onValueChange={setStatus}>
                      <SelectTrigger className="h-9 w-auto min-w-[200px] border-border">
                        <div className="flex items-center gap-2 min-w-0">
                          {status === "in-progress" ? (
                            <>
                              <RotateCw className="h-4 w-4 text-indigo-600 shrink-0" />
                              <span className="truncate text-xs text-indigo-600 font-semibold">
                                In progress
                              </span>
                            </>
                          ) : status === "closed" ? (
                            <>
                              <CheckSquare className="h-4 w-4 text-green-600 shrink-0" />
                              <span className="truncate text-xs text-green-600 font-semibold">
                                Closed
                              </span>
                            </>
                          ) : (
                            <>
                              <Circle className="h-4 w-4 text-muted-foreground shrink-0" />
                              <span className="truncate text-xs text-muted-foreground font-medium">
                                Open
                              </span>
                            </>
                          )}
                        </div>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem
                          value="open"
                          className="flex items-center gap-2 text-xs"
                        >
                          <Circle className="h-3 w-3 text-muted-foreground shrink-0" />
                          Open
                        </SelectItem>
                        <SelectItem
                          value="in-progress"
                          className="flex items-center gap-2 text-indigo-600"
                        >
                          <RotateCw className="h-3 w-3 text-indigo-600 shrink-0" />
                          In progress
                        </SelectItem>
                        <SelectItem
                          value="closed"
                          className="flex items-center gap-2 text-green-600"
                        >
                          <CheckSquare className="h-3 w-3 text-green-600 shrink-0" />
                          Closed
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="border-b overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                <div className="flex gap-6 min-w-max">
                  {[
                    { id: "details", label: "Details", icon: FileText },
                    { id: "notes", label: "Notes", icon: MessageSquare },
                    {
                      id: "attachments",
                      label: "Files/Attachments",
                      icon: Paperclip,
                    },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          "flex items-center gap-2 pb-3 border-b-2 transition-colors whitespace-nowrap shrink-0",
                          activeTab === tab.id
                            ? "border-indigo-600 text-indigo-600"
                            : "border-transparent text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="text-xs font-medium">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tab Content */}
              <div>
                {activeTab === "details" && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-medium text-foreground">
                      Assignment Summary
                    </h3>
                    <Textarea
                      placeholder="Describe what was done, issues found, next steps..."
                      value={form.summary}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, summary: e.target.value }))
                      }
                      className="min-h-[200px] resize-none"
                    />
                  </div>
                )}
                {activeTab === "notes" && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-medium text-foreground">Notes</h3>
                    <Textarea
                      placeholder="Optional notes or follow-ups"
                      value={form.notesText || ""}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, notesText: e.target.value }))
                      }
                      className="min-h-[200px] resize-none"
                    />
                  </div>
                )}
                {activeTab === "attachments" && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-medium text-foreground">
                      Files/Attachments
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      No files attached yet.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="border-t px-6 py-4 bg-card flex items-center justify-between gap-3">
            <Button
              variant="outline"
              className="px-6"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              className="px-6 bg-indigo-600 hover:bg-indigo-700 text-white"
              onClick={handleSave}
            >
              Add Report
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

