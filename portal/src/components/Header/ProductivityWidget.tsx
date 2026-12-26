import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dot } from "@/components/page/Page";
import { STATE_META, WorkSessionActions } from "@/components/work-session/WorkSessionActions";
import { useWorkSession } from "@/components/work-session/useWorkSession";
import type { ActiveTimer } from "@/context/TimerContext";
import { formatDuration } from "@/lib/formatDuration";
import { openTaskIdFromPath } from "@/lib/taskRoutes";

const timerSeconds = (timer: ActiveTimer) =>
  (timer.accumulatedMs + (timer.running && timer.startedAtMs ? Date.now() - timer.startedAtMs : 0)) / 1000;

/** The employee's work session in the top bar: state and clock, with breaks, check-out and task timers inside. */
export function ProductivityWidget({ onCheckOut }: { onCheckOut?: () => void }) {
  const session = useWorkSession(onCheckOut);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const { currentState, current, activeTimer, timers } = session;
  const meta = STATE_META[currentState];
  const onBreak = currentState === "break" || currentState === "lunch";
  // On the task's own page its timer is already in view.
  const shownTimer = activeTimer && String(activeTimer.taskId) !== String(openTaskIdFromPath(pathname)) ? activeTimer : undefined;

  const openTask = (taskId: string) => {
    setOpen(false);
    navigate(`/app/tasks/${taskId}`);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="gap-2 px-2.5 shadow-none sm:px-3" aria-label={`Work session: ${meta.label}`}>
          <Dot className={meta.dot} />
          <span className={session.checkedIn ? "max-lg:hidden" : "max-sm:hidden"}>{meta.label}</span>
          {session.checkedIn && <span className="tabular-nums">{formatDuration((onBreak ? session.breakMs : session.workingMs) / 1000)}</span>}
          {shownTimer && <span className="hidden max-w-[140px] truncate border-l pl-2 font-normal text-muted-foreground xl:inline">{shownTimer.taskTitle}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} className="flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold"><Dot className={meta.dot} />{meta.label}</p>
          <p className="text-sm text-muted-foreground">
            {current ? `Checked in at ${format(current.checkInTime, "h:mm aaa")}` : "Your hours count from the moment you check in."}
          </p>
        </div>

        {current && (
          <dl className="grid grid-cols-3 gap-3 text-sm [&_dt]:text-muted-foreground [&_dd]:font-medium [&_dd]:tabular-nums">
            <div><dt>Worked</dt><dd>{formatDuration(session.workingMs / 1000)}</dd></div>
            <div><dt>Breaks</dt><dd>{formatDuration((session.totalBreakMs + (currentState === "break" ? session.breakMs : 0)) / 1000)}</dd></div>
            <div><dt>Lunch</dt><dd>{formatDuration((session.totalLunchMs + (currentState === "lunch" ? session.breakMs : 0)) / 1000)}</dd></div>
          </dl>
        )}

        <div className="border-t pt-3">
          <p className="mb-1 text-sm font-semibold">Task timers</p>
          {timers.length === 0 ? (
            <p className="text-sm text-muted-foreground">None running. Open a task to start one.</p>
          ) : (
            <ul className="max-h-48 overflow-y-auto">
              {[...timers].sort((a, b) => Number(b.running) - Number(a.running)).map((timer) => (
                <li key={timer.taskId}>
                  <button
                    type="button"
                    onClick={() => openTask(timer.taskId)}
                    className="group flex w-full items-baseline gap-3 rounded-sm py-1.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="min-w-0 flex-1 truncate group-hover:text-brand-ink group-hover:underline">{timer.taskTitle}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">{!timer.running && "Paused, "}{formatDuration(timerSeconds(timer))}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <WorkSessionActions session={session} />
      </PopoverContent>
    </Popover>
  );
}
