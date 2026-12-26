import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dot, Panel } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { fieldText } from "@/lib/customFields";
import { TASK_STATUSES, TASK_STATUS_META, isClosedStatus, normalizeTaskStatus } from "@/lib/taskStatus";
import { cn } from "@/lib/utils";
import type { AdminTask, AdminTaskStatus } from "@/types/adminTask";
import { formatDate } from "./taskDetailsUtils";

interface TaskDetailsSidebarProps {
  task: AdminTask;
  assigneeNames: string[];
  projectName?: string | null;
  createdByName: string;
  updatedAt: Date;
  /** Time across all sessions, including the running one. */
  trackedSeconds: number;
  sessions: number | null;
  timerRunning: boolean;
  timerPaused: boolean;
  /** Left out when the status cannot be changed. */
  onChangeTaskStatus?: (status: AdminTaskStatus) => void | Promise<void>;
}

const dayText = (date: Date) => date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export function TaskDetailsSidebar({
  task,
  assigneeNames,
  projectName,
  createdByName,
  updatedAt,
  trackedSeconds,
  sessions,
  timerRunning,
  timerPaused,
  onChangeTaskStatus,
}: TaskDetailsSidebarProps) {
  const [saving, setSaving] = useState(false);
  const status = normalizeTaskStatus(task.status);
  const dueDate = task.dueDate ? new Date(task.dueDate) : null;
  const endOfDueDay = dueDate ? new Date(dueDate).setHours(23, 59, 59, 999) : null;
  const overdue = endOfDueDay != null && endOfDueDay < Date.now() && !isClosedStatus(status);
  const estimateSeconds = (task.estimatedHours ?? 0) * 3600;
  const share = estimateSeconds ? Math.round((trackedSeconds / estimateSeconds) * 100) : null;

  const changeStatus = async (next: AdminTaskStatus) => {
    setSaving(true);
    try {
      await onChangeTaskStatus?.(next);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Panel title="Details">
        <dl className="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-3 px-[18px] pb-5 pt-1.5 text-sm [&_dd]:break-words [&_dt]:text-muted-foreground">
          <dt>Status</dt>
          <dd>
            {onChangeTaskStatus ? (
              <Select value={status} disabled={saving} onValueChange={(value) => void changeStatus(value as AdminTaskStatus)}>
                <SelectTrigger className="w-full shadow-none" aria-label="Status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_STATUSES.map((value) => (
                    <SelectItem key={value} value={value}><StatusText status={value} /></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <>
                <StatusText status={status} />
                <span className="text-muted-foreground">Add this task to a project to change its status.</span>
              </>
            )}
          </dd>
          <dt>{assigneeNames.length > 1 ? "Assignees" : "Assignee"}</dt>
          <dd>{assigneeNames.join(", ") || "Unassigned"}</dd>
          <dt>Project</dt>
          <dd>{projectName || "No project"}</dd>
          <dt>Priority</dt>
          <dd className="capitalize">{task.priority || "Not set"}</dd>
          {task.startDate && <><dt>Start</dt><dd>{dayText(new Date(task.startDate))}</dd></>}
          <dt>Due</dt>
          <dd className={cn(overdue && "text-destructive")}>{dueDate ? `${dayText(dueDate)}${overdue ? ", overdue" : ""}` : "No due date"}</dd>
          {createdByName.trim() && <><dt>Created by</dt><dd>{createdByName.trim()}</dd></>}
          <dt>Created</dt>
          <dd>{task.createdAt ? dayText(new Date(task.createdAt)) : "Unknown"}</dd>
          <dt>Updated</dt>
          <dd>{formatDate(updatedAt)}</dd>
          {task.tags.length > 0 && <><dt>Tags</dt><dd>{task.tags.join(", ")}</dd></>}
          {task.customFields?.map((field) => {
            const value = fieldText(field);
            return value && <div key={field.id} className="contents"><dt className="break-words">{field.name}</dt><dd>{value}</dd></div>;
          })}
        </dl>
      </Panel>

      <Panel
        title="Time"
        aside={
          (timerRunning || timerPaused) && (
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <Dot className={timerRunning ? "bg-success" : "bg-warning"} />
              {timerRunning ? "Timer running" : "Timer paused"}
            </span>
          )
        }
      >
        <div className="px-[18px] pb-5 text-sm">
          <p className="text-[22px] font-semibold leading-8 tabular-nums">{formatDuration(trackedSeconds)}</p>
          <p className="text-muted-foreground">
            {estimateSeconds ? `of ${task.estimatedHours}h estimated` : "No estimate set"}
            {!!sessions && `, in ${sessions} ${sessions === 1 ? "session" : "sessions"}`}
          </p>
          {share !== null && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-track" role="img" aria-label={`${share}% of the estimate used`}>
              <div className={cn("h-full rounded-full", share > 100 ? "bg-destructive" : "bg-brand")} style={{ width: `${Math.min(100, share)}%` }} />
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}

function StatusText({ status }: { status: AdminTaskStatus }) {
  const meta = TASK_STATUS_META[status];
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <Dot className={meta.dot} />
      {meta.label}
    </span>
  );
}
