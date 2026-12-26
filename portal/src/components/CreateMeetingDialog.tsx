import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { projectApi } from "@/services/projectService";
import { projectTaskApi } from "@/services/project-task-service";
import { taskDetailsApi } from "@/services/task-details-service";

interface Option {
  id: number;
  label: string;
}

function isHttpUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Schedule a meeting against an existing project task.
 * Meetings are stored per task (`postTaskMeeting`), so a project and task are required.
 */
export function CreateMeetingDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [projects, setProjects] = useState<Option[]>([]);
  const [tasks, setTasks] = useState<Option[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [projectId, setProjectId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setProjectId("");
    setTaskId("");
    setTitle("");
    setDate("");
    setTime("");
    setUrl("");
    setNotes("");
    setTasks([]);
    let cancelled = false;
    setProjectsLoading(true);
    projectApi
      .getAllProjects()
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res.data) ? res.data : [];
        setProjects(
          rows
            .filter((p) => p.projectId > 0 && p.projectName)
            .map((p) => ({ id: p.projectId, label: p.projectName }))
            .sort((a, b) => a.label.localeCompare(b.label))
        );
      })
      .catch(() => {
        if (!cancelled) toast.error("Couldn't load projects");
      })
      .finally(() => {
        if (!cancelled) setProjectsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !projectId) {
      setTasks([]);
      return;
    }
    let cancelled = false;
    setTasksLoading(true);
    setTaskId("");
    projectTaskApi
      .getTasksByProject(projectId)
      .then((list) => {
        if (cancelled) return;
        setTasks(
          list
            .map((task) => {
              const id = Number(task.patchTaskId || task.id);
              return { id, label: task.title || `Task ${id}` };
            })
            .filter((task) => Number.isFinite(task.id) && task.id > 0)
        );
      })
      .catch(() => {
        if (!cancelled) toast.error("Couldn't load tasks for that project");
      })
      .finally(() => {
        if (!cancelled) setTasksLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, projectId]);

  const urlOk = isHttpUrl(url);
  const canSave =
    Boolean(projectId && taskId && title.trim() && date && time) && urlOk && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await taskDetailsApi.postTaskMeeting({
        taskId: Number(taskId),
        projectId: Number(projectId),
        title: title.trim(),
        meetingDate: new Date(date).toISOString(),
        meetingTime: time.trim(),
        meetingUrl: url.trim(),
        notes: notes.trim(),
        participants: [],
      });
      toast.success("Meeting created");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't create the meeting");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-[480px]">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="text-[16px] font-semibold tracking-tight">Create meeting</DialogTitle>
          <p className="text-[12px] text-muted-foreground">
            Meetings are attached to a task. Pick the project and task, then set a time.
          </p>
        </DialogHeader>

        <div className="flex flex-col gap-3 px-5 py-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-foreground">Project</span>
            <Select value={projectId} onValueChange={setProjectId} disabled={projectsLoading}>
              <SelectTrigger className="rounded-xl">
                <SelectValue placeholder="Select a project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-foreground">Task</span>
            <Select
              value={taskId}
              onValueChange={setTaskId}
              disabled={!projectId || tasksLoading || tasks.length === 0}
            >
              <SelectTrigger className="rounded-xl">
                <SelectValue
                  placeholder={
                    !projectId
                      ? "Choose a project first"
                      : tasksLoading
                        ? "Select a task"
                        : tasks.length === 0
                          ? "No tasks in this project"
                          : "Select a task"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {tasks.map((t) => (
                  <SelectItem key={t.id} value={String(t.id)}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-foreground">Title</span>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Sprint review"
              className="rounded-xl"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-foreground">Date</span>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-xl" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-foreground">Time</span>
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="rounded-xl" />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-foreground">Meeting link</span>
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://"
              className="rounded-xl"
            />
            {!urlOk ? <span className="text-[11px] text-rose-600">Use a link that starts with http:// or https://</span> : null}
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-foreground">Notes</span>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Agenda, optional"
              className="min-h-[72px] rounded-xl"
            />
          </label>
        </div>

        <DialogFooter className="border-t border-border/60 bg-muted/30 px-5 py-3">
          <Button type="button" variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" className="rounded-xl" disabled={!canSave} onClick={() => void handleSave()}>
            {saving ? "Creating…" : "Create meeting"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
