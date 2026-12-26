import { useState } from "react";
import { useQueryClient } from "react-query";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { toast } from "sonner";
import { errorText } from "@/components/page/Page";
import { useSessionContext } from "@/context/SessionContext";
import { useTimerContext } from "@/context/TimerContext";
import { formatDuration } from "@/lib/formatDuration";
import { breakPauseNote, LUNCH_PAUSE_NOTE, pauseRunningTimersWithNote } from "@/services/pauseRunningTimersForBreak";
import { sessionService } from "@/services/sessionService";

export const BREAK_TYPES = ["Restroom", "Refreshment", "Personal", "Wellness"] as const;
export type BreakKind = "Lunch" | (typeof BREAK_TYPES)[number];

/** The work session with its actions. The dashboard and the top bar use the same ones, so both do the same thing. */
export function useWorkSession(onCheckedOut?: () => void) {
  const session = useSessionContext();
  const { timers, pauseTimer } = useTimerContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const local = sessionService.getCurrentSession();
  const activeTimer = timers.find((timer) => timer.running);

  const run = async (action: () => Promise<void>, failed: string) => {
    setBusy(true);
    try {
      await action();
      return true;
    } catch (error) {
      toast.error(failed, { description: errorText(error) });
      return false;
    } finally {
      setBusy(false);
      void queryClient.invalidateQueries(["my-hours"]);
      void queryClient.invalidateQueries(["my-activity"]);
    }
  };

  /** Task time must not run on through a break or after check-out. */
  const pauseTasks = async (note: string) => {
    const { failedCount } = await pauseRunningTimersWithNote(timers, pauseTimer, note);
    if (failedCount) toast.warning("The task timer could not be paused on the server", { description: "Open the task and check its timer." });
  };

  return {
    ...session,
    busy,
    checkedIn: session.currentState !== "idle",
    /** Null when not checked in. */
    current: local?.isActive ? local : null,
    activeTimer,
    timers,

    checkIn: () =>
      run(async () => {
        const at = await session.checkIn();
        toast.success(`Checked in at ${format(at, "h:mm aaa")}`);
      }, "Check-in failed"),

    takeBreak: (kind: BreakKind) =>
      run(async () => {
        // Session first: if it fails, the task timer keeps running.
        if (kind === "Lunch") await session.startLunch();
        else await session.startBreak(`Started ${kind.toLowerCase()} break`);
        await pauseTasks(kind === "Lunch" ? LUNCH_PAUSE_NOTE : breakPauseNote(kind));
        toast.success(kind === "Lunch" ? "Lunch started" : "Break started", activeTimer && { description: `The timer on ${activeTimer.taskTitle} is paused.` });
      }, "The break could not be started"),

    resume: () =>
      run(async () => {
        await session.endCurrentEntry();
        const paused = timers.find((timer) => !timer.running);
        toast.success(
          "Back to work",
          activeTimer || !paused
            ? undefined
            : { description: `The timer on ${paused.taskTitle} is still paused.`, action: { label: "Open task", onClick: () => navigate(`/app/tasks/${paused.taskId}`) } }
        );
      }, "The break could not be ended"),

    finish: () =>
      run(async () => {
        const result = await session.checkOut();
        await pauseTasks("Checked out");
        toast.success("Checked out", { description: `You worked ${formatDuration(result.totalWorkingTimeMs / 1000)}.` });
        // Leaves time to read the message; checking out also signs out.
        setTimeout(() => onCheckedOut?.(), 1500);
      }, "Check-out failed"),
  };
}

export type WorkSessionControls = ReturnType<typeof useWorkSession>;
