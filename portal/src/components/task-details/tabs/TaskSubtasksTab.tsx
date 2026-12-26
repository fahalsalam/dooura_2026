import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Message } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { cn } from "@/lib/utils";
import type { SubtaskTimerState, TaskDetailSubtaskPayload } from "@/services/task-details-service";

interface TaskSubtasksTabProps {
  subtasks: TaskDetailSubtaskPayload[];
  onToggle: (subtaskId: string, completed: boolean) => void;
  /** The subtask being saved. */
  busyId?: string | null;
  timers?: Map<string, SubtaskTimerState>;
  /** Current time, ticking while a subtask runs. */
  nowMs?: number;
  timerBusyId?: string | null;
  onStartTimer: (subtaskId: string) => void;
  onStopTimer: (subtaskId: string) => void;
}

const subtaskNote = (subtask: TaskDetailSubtaskPayload) =>
  [
    subtask.assigneeName ?? "Unassigned",
    subtask.dueDate && `due ${subtask.dueDate.toLocaleDateString(undefined, { day: "numeric", month: "short" })}`,
    subtask.priority && `${subtask.priority} priority`,
  ]
    .filter(Boolean)
    .join(", ");

export function TaskSubtasksTab({ subtasks, onToggle, busyId, timers, nowMs, timerBusyId, onStartTimer, onStopTimer }: TaskSubtasksTabProps) {
  if (subtasks.length === 0) {
    return (
      <div className="rounded-lg border bg-card">
        <Message title="No subtasks" description="Edit the task to break it into smaller steps." />
      </div>
    );
  }
  const now = nowMs ?? Date.now();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{subtasks.filter((subtask) => subtask.completed).length} of {subtasks.length} completed</p>
      <ul className="divide-y rounded-lg border bg-card text-sm">
        {subtasks.map((subtask) => {
          const timer = timers?.get(subtask.id);
          const running = timer?.running ?? false;
          const elapsed = (timer?.accumulatedMs ?? 0) + (running && timer?.anchorMs ? Math.max(0, now - timer.anchorMs) : 0);
          return (
            <li key={subtask.id} className="flex items-center gap-3 px-[18px] py-2.5">
              <Checkbox
                className="block"
                aria-label={`${subtask.title} completed`}
                checked={subtask.completed}
                disabled={busyId === subtask.id}
                onCheckedChange={(value) => onToggle(subtask.id, value === true)}
              />
              <div className="min-w-0 flex-1">
                <p className={cn("break-words", subtask.completed && "text-muted-foreground line-through")}>{subtask.title}</p>
                <p className="text-[13px] text-muted-foreground">{subtaskNote(subtask)}</p>
              </div>
              <span className={cn("shrink-0 tabular-nums", running ? "font-medium" : "text-muted-foreground")}>{formatDuration(elapsed / 1000)}</span>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 shrink-0"
                disabled={timerBusyId === subtask.id}
                aria-label={`${running ? "Stop" : "Start"} timer for ${subtask.title}`}
                onClick={() => (running ? onStopTimer(subtask.id) : onStartTimer(subtask.id))}
              >
                {running ? <Square /> : <Play />}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
