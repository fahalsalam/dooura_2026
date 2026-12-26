import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { sessionService } from "@/services/sessionService";
import { checkIn as startOnServer, getMyWorkSession } from "@/services/workSession";
import { selectIsAdmin } from "@/store/authSlice";
import { useAppSelector } from "@/store/hooks";
import {
  apiService,
  ApiError,
  TimeEntryStartRequest,
  TimeEntryEndRequest,
  WorkSessionEndRequest,
} from "@/services/api";


export type SessionState = "working" | "break" | "lunch" | "idle";

export interface CheckOutResult {
  totalWorkingTimeMs: number;
  totalBreakTimeMs: number;
  totalLunchTimeMs: number;
}

export interface SessionContextValue {
  /** Current session state driven by the server */
  currentState: SessionState;
  /** Live working time in ms (excludes all breaks) */
  workingMs: number;
  /** Live current-break duration in ms (only >0 when on break/lunch) */
  breakMs: number;
  /** Accumulated completed-break time for this session (from server) */
  totalBreakMs: number;
  /** Accumulated completed-lunch time for this session (from server) */
  totalLunchMs: number;
  /** True while a server sync is in flight */
  isSyncing: boolean;
  /** False until the server has said once whether the employee is checked in. */
  isReady: boolean;
  /** Why the last sync failed; null when it worked. */
  syncError: unknown;
  /** Check in on the server and start the clock. */
  checkIn: () => Promise<Date>;
  /** Start a break via the API (notes = break sub-type for the dashboard dialog) */
  startBreak: (notes?: string) => Promise<void>;
  /** Start a lunch break via the API */
  startLunch: () => Promise<void>;
  /** End whichever break/lunch is currently active on the server */
  endCurrentEntry: () => Promise<void>;
  /** Replace the local session with the one the server has */
  syncWithServer: () => Promise<void>;
  /** Returns the current server session-id, asking the server if it is not known yet */
  ensureApiSessionId: () => Promise<number | null>;
  /**
   * Clear UI session state after a successful `/timedesk/end`.
   */
  clearAfterCheckout: () => void;
  /**
   * End the work session via `/timedesk/end` and clear local state.
   * Same action as the dashboard Active Session "Out" button.
   */
  checkOut: () => Promise<CheckOutResult>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [currentState, setCurrentState] = useState<SessionState>("idle");
  // Keep a ref so async callbacks always read the latest state without stale closures
  const currentStateRef = useRef<SessionState>("idle");
  const [workingMs, setWorkingMs] = useState(0);
  const [breakMs, setBreakMs] = useState(0);
  const [totalBreakMs, setTotalBreakMs] = useState(0);
  const [totalLunchMs, setTotalLunchMs] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [syncError, setSyncError] = useState<unknown>(null);
  // Admins don't track their own time.
  const tracksTime = !useAppSelector(selectIsAdmin);

  // Keep currentStateRef in sync so async callbacks read the freshest value
  useEffect(() => {
    currentStateRef.current = currentState;
  }, [currentState]);

  /** Only the newest answer counts: one that was on its way before a break or check-out is out of date. */
  const syncRun = useRef(0);

  const showLocal = useCallback(() => {
    const session = sessionService.getCurrentSession();
    const active = session?.isActive === true;
    setCurrentState(active ? sessionService.getCurrentState() : "idle");
    setWorkingMs(sessionService.getCurrentWorkingTime());
    setBreakMs(sessionService.getCurrentBreakTime());
    setTotalBreakMs(active ? session.totalBreakTime : 0);
    setTotalLunchMs(active ? session.totalLunchTime : 0);
  }, []);

  const syncWithServer = useCallback(async () => {
    const run = ++syncRun.current;
    setIsSyncing(true);
    try {
      const open = await getMyWorkSession();
      if (run !== syncRun.current) return;
      const wasActive = sessionService.getCurrentSession()?.isActive === true;
      sessionService.adoptServerSession(open);
      if (open && !wasActive) void window.electronAPI?.setCheckedIn?.();
      setSyncError(null);
    } catch (error) {
      // Offline or the server is down: keep counting from what this browser knows.
      if (run === syncRun.current) setSyncError(error);
    } finally {
      if (run === syncRun.current) {
        showLocal();
        setIsSyncing(false);
        setIsReady(true);
      }
    }
  }, [showLocal]);

  const clearAfterCheckout = useCallback(() => {
    syncRun.current += 1;
    setIsSyncing(false);
    sessionService.clearApiSessionId();
    setCurrentState("idle");
    setWorkingMs(0);
    setBreakMs(0);
    setTotalBreakMs(0);
    setTotalLunchMs(0);
  }, []);

  const ensureApiSessionId = useCallback(async (): Promise<number | null> => {
    let id = sessionService.getApiSessionId();
    if (id) return id;
    await syncWithServer();
    return sessionService.getApiSessionId();
  }, [syncWithServer]);

  const checkOut = useCallback(async (): Promise<CheckOutResult> => {
    const apiSessionId = await ensureApiSessionId();
    if (!apiSessionId) {
      throw new ApiError(
        "You are not checked in. Check in first, then try again."
      );
    }

    const endSessionRequest: WorkSessionEndRequest = {
      sessionId: apiSessionId,
      checkOutTime: new Date().toISOString(),
      notes: "Work session completed",
    };
    syncRun.current += 1;

    await apiService.endWorkSession(endSessionRequest);
    const completedSession = sessionService.endSession();
    clearAfterCheckout();

    if (window.electronAPI?.setCheckedOut) {
      await window.electronAPI.setCheckedOut();
    }

    if (!completedSession) {
      return {
        totalWorkingTimeMs: 0,
        totalBreakTimeMs: 0,
        totalLunchTimeMs: 0,
      };
    }

    return {
      totalWorkingTimeMs: completedSession.totalWorkingTime,
      totalBreakTimeMs: completedSession.totalBreakTime,
      totalLunchTimeMs: completedSession.totalLunchTime,
    };
  }, [ensureApiSessionId, clearAfterCheckout]);

  // Live 1-second ticker so all consumers rerender automatically
  useEffect(() => {
    const id = setInterval(() => {
      const session = sessionService.getCurrentSession();
      const active = !!session?.isActive;
      if (active) {
        setCurrentState(sessionService.getCurrentState() as SessionState);
        setWorkingMs(sessionService.getCurrentWorkingTime());
        setBreakMs(sessionService.getCurrentBreakTime());
        setTotalBreakMs(session!.totalBreakTime);
        setTotalLunchMs(session!.totalLunchTime);
      } else {
        setCurrentState("idle");
        setWorkingMs(0);
        setBreakMs(0);
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Mirror sessionService events into React state
  useEffect(() => {
    const handler = () => {
      const session = sessionService.getCurrentSession();
      const active = !!session?.isActive;
      setCurrentState(
        active ? (sessionService.getCurrentState() as SessionState) : "idle"
      );
    };
    sessionService.addEventListener(handler);
    return () => sessionService.removeEventListener(handler);
  }, []);

  // The server knows about a check-in made in another browser, so ask it on load and when the tab is used again.
  useEffect(() => {
    if (!tracksTime) return;
    void syncWithServer();
    const onVisible = () => {
      if (document.visibilityState === "visible") void syncWithServer();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [syncWithServer, tracksTime]);

  const checkIn = useCallback(async () => {
    syncRun.current += 1;
    const at = await startOnServer();
    showLocal();
    return at;
  }, [showLocal]);

  const startBreak = useCallback(
    async (notes = "Started break") => {
      const apiSessionId = await ensureApiSessionId();
      if (!apiSessionId)
        throw new ApiError(
          "You are not checked in. Check in first, then try again."
        );

      const request: TimeEntryStartRequest = {
        sessionId: apiSessionId,
        entryType: "break",
        startTime: new Date().toISOString(),
        notes,
      };
      await apiService.startTimeEntry(request);
      sessionService.startBreak("break");
      setCurrentState("break");
      await syncWithServer();
    },
    [ensureApiSessionId, syncWithServer]
  );

  const startLunch = useCallback(async () => {
    const apiSessionId = await ensureApiSessionId();
    if (!apiSessionId)
      throw new ApiError(
        "You are not checked in. Check in first, then try again."
      );

    const request: TimeEntryStartRequest = {
      sessionId: apiSessionId,
      entryType: "lunch",
      startTime: new Date().toISOString(),
      notes: "Started lunch break",
    };
    await apiService.startTimeEntry(request);
    // Trust the entryType we sent — no need to re-fetch
    sessionService.startBreak("lunch");
    setCurrentState("lunch");
    await syncWithServer();
  }, [ensureApiSessionId, syncWithServer]);

  const endCurrentEntry = useCallback(async () => {
    const apiSessionId = await ensureApiSessionId();
    if (!apiSessionId)
      throw new ApiError(
        "You are not checked in. Check in first, then try again."
      );

    // Derive entryType from the current known state — avoids calling the
    // non-existent /entry/session/{id}/active endpoint.
    const state = currentStateRef.current;
    if (state !== "break" && state !== "lunch")
      throw new ApiError("No active time entry to end.");

    const entryType = state; // "break" | "lunch"

    const request: TimeEntryEndRequest = {
      sessionId: apiSessionId,
      entryType,
      endTime: new Date().toISOString(),
      notes: `Ended ${entryType}`,
    };
    await apiService.endTimeEntry(request);
    sessionService.endBreak(entryType);
    setCurrentState("working");
    await syncWithServer();
  }, [ensureApiSessionId, syncWithServer]);

  return (
    <SessionContext.Provider
      value={{
        currentState,
        workingMs,
        breakMs,
        totalBreakMs,
        totalLunchMs,
        isSyncing,
        isReady,
        syncError,
        checkIn,
        startBreak,
        startLunch,
        endCurrentEntry,
        syncWithServer,
        ensureApiSessionId,
        clearAfterCheckout,
        checkOut,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSessionContext(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx)
    throw new Error(
      "useSessionContext must be used within <SessionProvider>"
    );
  return ctx;
}
