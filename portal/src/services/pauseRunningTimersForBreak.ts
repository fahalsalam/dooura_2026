import type { ActiveTimer } from "@/context/TimerContext";
import type { AdminTask } from "@/types/adminTask";
import { getPatchTaskStatusHeaderId } from "@/services/project-task-service";
import { taskDetailsApi } from "@/services/task-details-service";

function parsePositiveNumber(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Same note format used when pausing a task for break from task details. */
export function breakPauseNote(breakType: string): string {
  return `Break — ${breakType}`.trim();
}

/** Same note used when pausing a task for lunch from task details. */
export const LUNCH_PAUSE_NOTE = "Lunch break";

/**
 * Pause every currently running task timer with the given note.
 * Used when break/lunch is started from the dashboard so task timers stay in sync.
 */
export async function pauseRunningTimersWithNote(
  timers: ActiveTimer[],
  pauseTimer: (taskId: string) => void,
  note: string
): Promise<{ pausedCount: number; failedCount: number }> {
  const running = timers.filter((t) => t.running);
  if (running.length === 0) return { pausedCount: 0, failedCount: 0 };

  const occurredAt = new Date().toISOString();
  let pausedCount = 0;
  let failedCount = 0;

  await Promise.all(
    running.map(async (timer) => {
      const task = timer.task as AdminTask & { projectId?: string };
      const numericTimerTaskId = parsePositiveNumber(
        getPatchTaskStatusHeaderId(task)
      );
      const numericProjectId = parsePositiveNumber(
        timer.projectId ?? task.projectId
      );

      try {
        if (numericTimerTaskId != null && numericProjectId != null) {
          const startTime =
            timer.startedAtMs != null
              ? new Date(timer.startedAtMs).toISOString()
              : occurredAt;

          await taskDetailsApi.postTaskTimerAction({
            taskId: numericTimerTaskId,
            projectId: numericProjectId,
            action: "pause",
            note,
            occurredAt,
            startTime,
            endTime: occurredAt,
          });
        }
        pauseTimer(timer.taskId);
        pausedCount += 1;
      } catch {
        // Still pause locally so Running Tasks / header reflect the pause.
        pauseTimer(timer.taskId);
        pausedCount += 1;
        failedCount += 1;
      }
    })
  );

  return { pausedCount, failedCount };
}

/** Pause running task timers for a dashboard break (typed break reason). */
export async function pauseRunningTimersForBreak(
  timers: ActiveTimer[],
  pauseTimer: (taskId: string) => void,
  breakType: string
): Promise<{ pausedCount: number; failedCount: number }> {
  return pauseRunningTimersWithNote(timers, pauseTimer, breakPauseNote(breakType));
}

/** Pause running task timers for a dashboard lunch break. */
export async function pauseRunningTimersForLunch(
  timers: ActiveTimer[],
  pauseTimer: (taskId: string) => void
): Promise<{ pausedCount: number; failedCount: number }> {
  return pauseRunningTimersWithNote(timers, pauseTimer, LUNCH_PAUSE_NOTE);
}
