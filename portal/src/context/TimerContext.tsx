import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import type { AdminTask } from "@/types/adminTask";
import { hydrateRunningTimersFromApi } from "@/services/hydrateRunningTimers";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ActiveTimer {
  taskId: string;
  task: AdminTask;
  taskTitle: string;
  projectName?: string;
  projectId?: string;
  running: boolean;
  /** Timestamp (ms) when current session started; null when paused */
  startedAtMs: number | null;
  /** Total ms accumulated from all completed sessions */
  accumulatedMs: number;
}

interface TimerContextValue {
  timers: ActiveTimer[];
  /** True while boot hydrate from getAssignedTasks + timer logs is in flight. */
  isHydrating: boolean;
  /**
   * Start a new timer for the task (or resume if paused).
   * `initialAccumulatedMs` seeds a fresh row after stop→start so the clock
   * continues from prior completed time instead of 00:00:00.
   */
  startTimer: (
    task: AdminTask,
    projectName?: string,
    projectId?: string,
    initialAccumulatedMs?: number
  ) => void;
  /** Pause the running timer, preserving accumulated time. */
  pauseTimer: (taskId: string) => void;
  /** Resume a paused timer. */
  resumeTimer: (taskId: string) => void;
  /** Remove a timer entirely. */
  removeTimer: (taskId: string) => void;
  /** Whether the timer is currently counting (not paused). */
  isRunning: (taskId: string) => boolean;
  /** Whether a timer entry exists (running or paused). */
  hasTimer: (taskId: string) => boolean;
  /** Total elapsed ms for a task, including current live session. */
  getElapsedMs: (taskId: string) => number;
  /** Hydrate/restore timer state from persisted backend logs. */
  syncTimerState: (
    task: AdminTask,
    options: {
      projectName?: string;
      projectId?: string;
      running: boolean;
      startedAtMs: number | null;
      accumulatedMs: number;
    }
  ) => void;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const TimerContext = createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: ReactNode }) {
  const [timers, setTimers] = useState<ActiveTimer[]>([]);
  const [isHydrating, setIsHydrating] = useState(true);
  const timersRef = useRef(timers);
  const hydratedRef = useRef(false);

  useEffect(() => {
    timersRef.current = timers;
  }, [timers]);

  const startTimer = useCallback(
    (
      task: AdminTask,
      projectName?: string,
      projectId?: string,
      initialAccumulatedMs?: number
    ) => {
      setTimers((prev) => {
        const existing = prev.find((t) => t.taskId === task.id);
        if (existing) {
          if (existing.running) return prev;
          return prev.map((t) =>
            t.taskId === task.id
              ? {
                  ...t,
                  running: true,
                  startedAtMs: Date.now(),
                  task,
                  accumulatedMs: Math.max(
                    t.accumulatedMs,
                    Math.max(0, initialAccumulatedMs ?? 0)
                  ),
                }
              : t
          );
        }
        return [
          ...prev,
          {
            taskId: task.id,
            task,
            taskTitle: task.title,
            projectName,
            projectId,
            running: true,
            startedAtMs: Date.now(),
            accumulatedMs: Math.max(0, initialAccumulatedMs ?? 0),
          },
        ];
      });
    },
    []
  );

  const pauseTimer = useCallback((taskId: string) => {
    setTimers((prev) =>
      prev.map((t) => {
        if (t.taskId !== taskId || !t.running) return t;
        const sessionMs = t.startedAtMs != null ? Date.now() - t.startedAtMs : 0;
        return {
          ...t,
          running: false,
          startedAtMs: null,
          accumulatedMs: t.accumulatedMs + sessionMs,
        };
      })
    );
  }, []);

  const resumeTimer = useCallback((taskId: string) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.taskId === taskId && !t.running
          ? { ...t, running: true, startedAtMs: Date.now() }
          : t
      )
    );
  }, []);

  const removeTimer = useCallback((taskId: string) => {
    setTimers((prev) => prev.filter((t) => t.taskId !== taskId));
  }, []);

  const isRunning = useCallback(
    (taskId: string) => timers.find((t) => t.taskId === taskId)?.running ?? false,
    [timers]
  );

  const hasTimer = useCallback(
    (taskId: string) => timers.some((t) => t.taskId === taskId),
    [timers]
  );

  const getElapsedMs = useCallback(
    (taskId: string) => {
      const t = timers.find((x) => x.taskId === taskId);
      if (!t) return 0;
      const sessionMs =
        t.running && t.startedAtMs != null ? Date.now() - t.startedAtMs : 0;
      return t.accumulatedMs + sessionMs;
    },
    [timers]
  );

  const syncTimerState = useCallback(
    (
      task: AdminTask,
      options: {
        projectName?: string;
        projectId?: string;
        running: boolean;
        startedAtMs: number | null;
        accumulatedMs: number;
      }
    ) => {
      setTimers((prev) => {
        const nextTimer: ActiveTimer = {
          taskId: task.id,
          task,
          taskTitle: task.title,
          projectName: options.projectName,
          projectId: options.projectId,
          running: options.running,
          startedAtMs: options.startedAtMs,
          accumulatedMs: Math.max(0, options.accumulatedMs),
        };
        const existingIndex = prev.findIndex((t) => t.taskId === task.id);
        if (existingIndex === -1) return [...prev, nextTimer];
        return prev.map((t) => (t.taskId === task.id ? nextTimer : t));
      });
    },
    []
  );

  // Cold start / refresh: rebuild open timers from assigned tasks + timer logs
  // (same source of truth as the task details page).
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    const controller = new AbortController();
    setIsHydrating(true);

    void hydrateRunningTimersFromApi({
      getExisting: () =>
        timersRef.current.map((t) => ({
          taskId: t.taskId,
          running: t.running,
          startedAtMs: t.startedAtMs,
          accumulatedMs: t.accumulatedMs,
        })),
      syncTimerState,
      removeTimer,
      signal: controller.signal,
    }).finally(() => {
      if (!controller.signal.aborted) setIsHydrating(false);
    });

    return () => {
      controller.abort();
      // The aborted run restored nothing, so a remount has to try again.
      hydratedRef.current = false;
    };
  }, [syncTimerState, removeTimer]);

  return (
    <TimerContext.Provider
      value={{
        timers,
        isHydrating,
        startTimer,
        pauseTimer,
        resumeTimer,
        removeTimer,
        isRunning,
        hasTimer,
        getElapsedMs,
        syncTimerState,
      }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export function useTimerContext() {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error("useTimerContext must be used within <TimerProvider>");
  return ctx;
}
