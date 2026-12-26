import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Calendar, Clock, ArrowUp, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Task } from "@/types/task";
import { safeFormatDate } from "../dateFormat";
import { TeamAvatar } from "./TeamAvatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function tasksListPath(projectIdProp: string | undefined, state: unknown): string {
  if (projectIdProp != null && String(projectIdProp) !== "") {
    return `/app/tasks/project/${projectIdProp}`;
  }
  const s = state as { projectId?: string } | undefined;
  const pid = s?.projectId;
  if (pid != null && String(pid) !== "") {
    return `/app/tasks/project/${pid}`;
  }
  return "/app/tasks";
}

interface TaskInfoPanelProps {
  task: Task;
  projectId?: string;
  timerRunning: boolean;
  timerPaused: boolean;
  liveElapsedMs: number;
  totalTrackedMs: number;
  onStartTimer: (note: string) => Promise<void>;
  onPauseTimer: (note: string) => Promise<void>;
  onStopTimer: (note: string) => Promise<void>;
}

type TimerActionType = "start" | "pause" | "stop";

function formatHoursAndMinutes(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${minutes}m`;
}

function formatLiveDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds}s`;
}

export function TaskInfoPanel({
  task,
  projectId,
  timerRunning,
  timerPaused,
  liveElapsedMs,
  totalTrackedMs,
  onStartTimer,
  onPauseTimer,
  onStopTimer,
}: TaskInfoPanelProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const tasksListPathResolved = tasksListPath(projectId, location.state);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isTimerDialogOpen, setIsTimerDialogOpen] = useState(false);
  const [timerActionType, setTimerActionType] = useState<TimerActionType>("start");
  const [timerReason, setTimerReason] = useState("");
  const [timerSubmitting, setTimerSubmitting] = useState(false);

  const priority = task.priority || "medium";
  const createdDate = safeFormatDate(task.createdDate, "MMM dd, yyyy") ?? "";
  const dueDate = safeFormatDate(task.dueDate, "MMM dd, yyyy") ?? "";
  const creatorName = task.creatorName?.trim() ?? "";

  const assignedMembers =
    task.assignee?.name && task.assignee.name !== "Unassigned"
      ? [
          {
            id: task.assignee.id || "assignee",
            name: task.assignee.name,
            avatar: task.assignee.avatar ?? "",
          },
        ]
      : [];
  const openTimerDialog = (action: TimerActionType) => {
    setTimerActionType(action);
    setTimerReason("");
    setIsTimerDialogOpen(true);
  };

  const handleConfirmTimerAction = async () => {
    if (timerSubmitting) return;
    setTimerSubmitting(true);
    const note = timerReason.trim() || "No note";
    try {
      if (timerActionType === "start") {
        await onStartTimer(note);
      } else if (timerActionType === "pause") {
        await onPauseTimer(note);
      } else {
        await onStopTimer(note);
      }
      setIsTimerDialogOpen(false);
      setTimerReason("");
    } finally {
      setTimerSubmitting(false);
    }
  };

  const priorityColors: Record<string, string> = {
    low: "text-green-600",
    medium: "text-yellow-600",
    high: "text-orange-600",
    urgent: "text-red-600",
  };

  return (
    <div className="p-4 space-y-4">
      <div className="rounded-xl border bg-muted/20 p-4 space-y-4">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Task Summary
        </p>

        {creatorName && (
          <div className="flex items-center gap-2">
            <UserRound className="h-4 w-4 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-[11px] text-muted-foreground">Created By</p>
              <p className="text-sm text-foreground truncate">{creatorName}</p>
            </div>
          </div>
        )}

        {assignedMembers.length > 0 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-foreground">Assigned</p>
            <div className="flex -space-x-2">
              {assignedMembers.map((member) => (
                <TeamAvatar key={member.id} member={member} />
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          <p className="text-sm text-foreground">Priority</p>
          <div className="flex items-center gap-1.5">
            <ArrowUp className={`h-4 w-4 ${priorityColors[priority] || "text-muted-foreground"}`} />
            <span className="text-sm text-foreground capitalize">{priority}</span>
          </div>
        </div>

        {dueDate && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-foreground">Deadline</p>
            <p className="text-sm text-foreground">{dueDate}</p>
          </div>
        )}

        {createdDate && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>Created {createdDate}</span>
          </div>
        )}
      </div>

      {/* Time Tracking */}
      <div className="rounded-xl border bg-background p-4 space-y-3">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Time Tracking
        </p>
        <div className="flex items-center justify-between text-sm text-foreground">
          <span>{formatHoursAndMinutes(totalTrackedMs)} logged</span>
          <span className="text-xs text-muted-foreground">
            {timerRunning
              ? `Running: ${formatLiveDuration(liveElapsedMs)}`
              : timerPaused
                ? "Paused"
                : "Stopped"}
          </span>
        </div>
      </div>
      {!timerRunning ? (
        <Button
          variant="outline"
          size="sm"
          className="w-full bg-gray-900 text-white hover:bg-gray-800"
          onClick={() => openTimerDialog("start")}
        >
          <Clock className="h-4 w-4 mr-2" />
          {timerPaused ? "Resume timer" : "Start timer"}
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="w-full bg-amber-500 text-white hover:bg-amber-600"
          onClick={() => openTimerDialog("pause")}
        >
          <Clock className="h-4 w-4 mr-2" />
          Pause
        </Button>
      )}
      {(timerRunning || timerPaused) && (
        <Button
          variant="outline"
          size="sm"
          className="w-full border-red-200 text-red-700 hover:bg-red-50"
          onClick={() => openTimerDialog("stop")}
        >
          Stop timer
        </Button>
      )}

      {/* Remove Task Button */}
      <div className="pt-3 border-t">
        <Button
          variant="destructive"
          size="sm"
          className="w-full"
          onClick={() => setIsDeleteDialogOpen(true)}
        >
          <Trash2 className="h-4 w-4 mr-2" />
          Remove Task
        </Button>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Task</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this task? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                console.log("Removing task:", task.id);
                // Navigate back to tasks list after removal
                navigate(tasksListPathResolved);
              }}
              className="bg-red-600 hover:bg-red-700"
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Timer Action Dialog */}
      <Dialog open={isTimerDialogOpen} onOpenChange={setIsTimerDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {timerActionType === "start"
                ? timerPaused
                  ? "Resume Timer"
                  : "Start Timer"
                : timerActionType === "pause"
                  ? "Pause Timer"
                  : "Stop Timer"}
            </DialogTitle>
            <DialogDescription>
              Add a note for this timer action.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="timer-reason">Note</Label>
            <Textarea
              id="timer-reason"
              placeholder="Enter note..."
              value={timerReason}
              onChange={(e) => setTimerReason(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsTimerDialogOpen(false);
                setTimerReason("");
              }}
              disabled={timerSubmitting}
            >
              Cancel
            </Button>
            <Button
              className={
                timerActionType === "stop"
                  ? "bg-red-600 hover:bg-red-700"
                  : timerActionType === "pause"
                    ? "bg-amber-500 hover:bg-amber-600"
                    : "bg-gray-900 hover:bg-gray-800"
              }
              onClick={() => void handleConfirmTimerAction()}
              disabled={timerSubmitting}
            >
              {timerSubmitting
                ? "Saving..."
                : timerActionType === "start"
                  ? timerPaused
                    ? "Resume Timer"
                    : "Start Timer"
                  : timerActionType === "pause"
                    ? "Pause Timer"
                    : "Stop Timer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

