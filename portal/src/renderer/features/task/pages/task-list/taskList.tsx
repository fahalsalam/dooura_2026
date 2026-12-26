// Shared by the company task list and the employee's own.
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SheetClose, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { RowLink } from "@/components/page/DataTable";
import { Dot, errorText } from "@/components/page/Page";
import { TASK_STATUSES, TASK_STATUS_META, isClosedStatus } from "@/lib/taskStatus";
import { cn } from "@/lib/utils";
import { apiService } from "@/services/api";
import { dueLabel, type CompanyTask } from "@/services/companyTasks";
import { mapAdminTaskStatusToPatchApi, projectTaskApi } from "@/services/project-task-service";
import type { AdminTaskPriority, AdminTaskStatus } from "@/types/adminTask";

export type ListTask = Omit<CompanyTask, "assignees" | "assigneeIds" | "createdAt">;

const PRIORITY_RANK: Record<AdminTaskPriority, number> = { urgent: 3, high: 2, medium: 1, low: 0 };
const PRIORITY_LABEL: Record<AdminTaskPriority, string> = { urgent: "Urgent", high: "High", medium: "Medium", low: "Low" };
/** Larger than any due date in milliseconds. */
const CLOSED_OFFSET = 1e14;

/** The status procedure only updates tasks that belong to a project. */
export const canChangeStatus = (task: ListTask) => task.projectId != null;

export function matchesSearch(task: ListTask, search: string) {
  const q = search.trim().toLowerCase();
  return !q || task.title.toLowerCase().includes(q) || (task.projectName ?? "").toLowerCase().includes(q) || String(task.taskId) === q.replace(/^#/, "");
}

export function StatusLabel({ status }: { status: AdminTaskStatus }) {
  const meta = TASK_STATUS_META[status];
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <Dot className={meta.dot} />
      {meta.label}
    </span>
  );
}

export function taskColumns<T extends ListTask>(onOpen: (task: T) => void): Record<"title" | "project" | "status" | "priority" | "due", ColumnDef<T>> {
  return {
    title: {
      id: "title",
      accessorFn: (task) => task.title.toLowerCase(),
      header: "Task",
      meta: { className: "max-w-0 w-[34%]" },
      cell: ({ row }) => <RowLink note={`#${row.original.taskId}`} onClick={() => onOpen(row.original)}>{row.original.title}</RowLink>,
    },
    project: {
      id: "project",
      accessorFn: (task) => task.projectName ?? undefined,
      sortUndefined: "last",
      header: "Project",
      meta: { className: "max-w-0 w-[17%] truncate" },
      cell: ({ row }) => row.original.projectName ?? <span className="text-muted-foreground">No project</span>,
    },
    status: {
      id: "status",
      accessorFn: (task) => TASK_STATUSES.indexOf(task.status),
      header: "Status",
      cell: ({ row }) => <StatusLabel status={row.original.status} />,
    },
    priority: {
      id: "priority",
      accessorFn: (task) => (task.priority ? PRIORITY_RANK[task.priority] : undefined),
      sortUndefined: "last",
      header: "Priority",
      cell: ({ row }) => (row.original.priority ? PRIORITY_LABEL[row.original.priority] : "–"),
    },
    due: {
      id: "due",
      // Open work first: finished tasks sort after every open one.
      accessorFn: (task) => (task.dueDate ? task.dueDate.getTime() + (isClosedStatus(task.status) ? CLOSED_OFFSET : 0) : undefined),
      sortUndefined: "last",
      header: "Due",
      meta: { className: "whitespace-nowrap" },
      cell: ({ row: { original: task } }) => (task.dueDate ? <span className={cn(task.overdue && "text-destructive")}>{dueLabel(task)}</span> : "–"),
    },
  };
}

/** Changes the status of one or more tasks and says how it went. */
export async function changeTaskStatus(targets: ListTask[], status: AdminTaskStatus, refresh: () => Promise<unknown>) {
  const actorUserId = Number(apiService.getUserData()?.userId ?? 0);
  let failed = 0;
  let reason = "";
  // One request per task (the API has no bulk call), a few at a time.
  for (let i = 0; i < targets.length; i += 5) {
    const results = await Promise.allSettled(
      targets.slice(i, i + 5).map((task) => projectTaskApi.patchTaskStatus(task.taskId, { status: mapAdminTaskStatusToPatchApi(status), actorUserId }))
    );
    for (const result of results) {
      if (result.status === "rejected") {
        failed += 1;
        reason = errorText(result.reason);
      }
    }
  }
  await refresh();
  const changed = targets.length - failed;
  const label = TASK_STATUS_META[status].label.toLowerCase();
  if (failed) toast.error(targets.length === 1 ? "The status could not be changed" : `${failed} of ${targets.length} tasks could not be changed`, { description: reason });
  else toast.success(changed === 1 ? `Status changed to ${label}` : `${changed} tasks changed to ${label}`);
}

/** Side panel with the task's main facts. `assignee` and `extra` are dt/dd pairs for the company list. */
export function TaskPanel({ task, saving, path, assignee, extra, onStatusChange }: {
  task: ListTask;
  saving: boolean;
  path: string;
  assignee?: ReactNode;
  extra?: ReactNode;
  onStatusChange: (status: AdminTaskStatus) => void;
}) {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-5 p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <SheetDescription>#{task.taskId}</SheetDescription>
          <SheetTitle className="break-words text-lg font-semibold leading-6">{task.title}</SheetTitle>
        </div>
        <SheetClose asChild>
          <Button variant="ghost" size="icon" aria-label="Close details"><X /></Button>
        </SheetClose>
      </div>

      <dl className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-3 text-sm [&_dt]:text-muted-foreground">
        <dt>Status</dt>
        <dd>
          {canChangeStatus(task) ? (
            <Select value={task.status} disabled={saving} onValueChange={(value) => onStatusChange(value as AdminTaskStatus)}>
              <SelectTrigger className="w-44 shadow-none" aria-label="Status"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TASK_STATUSES.map((status) => <SelectItem key={status} value={status}><StatusLabel status={status} /></SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <>
              <StatusLabel status={task.status} />
              <span className="text-muted-foreground">Add this task to a project to change its status.</span>
            </>
          )}
        </dd>
        {assignee}
        <dt>Project</dt>
        <dd>{task.projectName ?? "No project"}</dd>
        <dt>Priority</dt>
        <dd>{task.priority ? PRIORITY_LABEL[task.priority] : "Not set"}</dd>
        <dt>Due</dt>
        <dd className={cn(task.overdue && "text-destructive")}>{dueLabel(task)}</dd>
        <dt>Estimate</dt>
        <dd>{task.estimatedHours ? `${task.estimatedHours}h` : "Not set"}</dd>
        {extra}
      </dl>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => navigate(`${path}/${task.taskId}`)}>Open full task</Button>
        {task.projectId != null && (
          <Button variant="outline" onClick={() => navigate(`/app/board?project=${task.projectId}`)}>Open project board</Button>
        )}
      </div>
    </div>
  );
}
