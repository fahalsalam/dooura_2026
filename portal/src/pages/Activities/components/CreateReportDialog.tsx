import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ActivityReport, SupportType, TaskCategory } from "../types";
import { toast } from "sonner";

type FormState = Omit<ActivityReport, "id">;

interface CreateReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (report: Omit<ActivityReport, "id">) => void;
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
  notes: "",
  status: "open",
  ticketId: "",
};

export function CreateReportDialog({
  open,
  onOpenChange,
  onSave,
}: CreateReportDialogProps) {
  const [form, setForm] = useState<FormState>(initialState);

  useEffect(() => {
    if (!open) {
      setForm(initialState);
    }
  }, [open]);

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

  const handleSave = () => {
    if (!form.customerName || !form.requester || !form.summary || !form.date) {
      toast.error("Customer, requester, date and summary are required.");
      return;
    }
    onSave(form);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>New Activity Report</DialogTitle>
          <DialogDescription>
            Capture the activity report details matching the provided template.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Customer Name & Address</Label>
              <Input
                placeholder="Customer name"
                value={form.customerName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, customerName: e.target.value }))
                }
              />
              <Textarea
                placeholder="Address details"
                value={form.customerAddress}
                onChange={(e) =>
                  setForm((p) => ({ ...p, customerAddress: e.target.value }))
                }
                className="min-h-[90px]"
              />
            </div>
            <div className="space-y-3">
              <div className="rounded-lg border p-3 space-y-2">
                <Label>Support Type</Label>
                <div className="grid grid-cols-2 gap-2">
                  {SUPPORT_OPTIONS.map((option) => (
                    <label
                      key={option.id}
                      className="flex items-center gap-2 text-sm"
                    >
                      <Checkbox
                        checked={form.supportTypes.includes(option.id)}
                        onCheckedChange={() =>
                          toggleMulti("supportTypes", option.id)
                        }
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="rounded-lg border p-3 space-y-2">
                <Label>Task Type</Label>
                <div className="grid grid-cols-2 gap-2">
                  {TASK_OPTIONS.map((option) => (
                    <label
                      key={option.id}
                      className="flex items-center gap-2 text-sm"
                    >
                      <Checkbox
                        checked={form.taskTypes.includes(option.id)}
                        onCheckedChange={() =>
                          toggleMulti("taskTypes", option.id)
                        }
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-lg border p-3 space-y-3">
              <Label>Task Attended</Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Date</Label>
                  <Input
                    type="date"
                    value={form.date}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, date: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Reported Date</Label>
                  <Input
                    type="date"
                    value={form.reportedDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, reportedDate: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label>Start Time</Label>
                  <Input
                    type="time"
                    value={form.startTime}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, startTime: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Finish Time</Label>
                  <Input
                    type="time"
                    value={form.finishTime}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, finishTime: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Reported Time</Label>
                  <Input
                    type="time"
                    value={form.reportedTime}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, reportedTime: e.target.value }))
                    }
                  />
                </div>
              </div>
            </div>
            <div className="rounded-lg border p-3 space-y-3">
              <Label>Requester & Location</Label>
              <div className="space-y-1">
                <Label>Requester</Label>
                <Input
                  value={form.requester}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, requester: e.target.value }))
                  }
                  placeholder="Requester name"
                />
              </div>
              <div className="space-y-1">
                <Label>Location</Label>
                <Input
                  value={form.location}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, location: e.target.value }))
                  }
                  placeholder="City, site or remote"
                />
              </div>
              <div className="space-y-1">
                <Label>Ticket / Reference</Label>
                <Input
                  value={form.ticketId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, ticketId: e.target.value }))
                  }
                  placeholder="Optional reference id"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Assignment Summary</Label>
            <Textarea
              value={form.summary}
              onChange={(e) =>
                setForm((p) => ({ ...p, summary: e.target.value }))
              }
              placeholder="Describe what was done, issues found, next steps..."
              className="min-h-[120px]"
            />
          </div>
          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea
              value={form.notes}
              onChange={(e) =>
                setForm((p) => ({ ...p, notes: e.target.value }))
              }
              placeholder="Optional notes or follow-ups"
            />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save report</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


