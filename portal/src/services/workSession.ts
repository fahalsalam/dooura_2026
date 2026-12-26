// The signed-in employee's work session, as the server has it.
import { apiClient } from "./api-client";
import { ApiError, apiService } from "./api";
import { sessionService } from "./sessionService";

interface SessionRow {
  sessionId: number;
  checkInTime: string;
  entryType: "break" | "lunch" | null;
  startTime: string | null;
  endTime: string | null;
}

export interface OpenWorkSession {
  sessionId: number;
  checkInTime: Date;
  breaks: { type: "break" | "lunch"; start: Date; end: Date | null }[];
}

export function toOpenSession(rows: SessionRow[]): OpenWorkSession | null {
  if (rows.length === 0) return null;
  return {
    sessionId: rows[0].sessionId,
    checkInTime: new Date(rows[0].checkInTime),
    breaks: rows
      .filter((row) => row.entryType && row.startTime)
      .map((row) => ({
        type: row.entryType as "break" | "lunch",
        start: new Date(row.startTime as string),
        end: row.endTime ? new Date(row.endTime) : null,
      })),
  };
}

/** Null when the employee is not checked in, on this computer or any other. */
export async function getMyWorkSession(): Promise<OpenWorkSession | null> {
  const response = await apiClient.get<{ data: SessionRow[] }>("/timedesk/mine");
  return toOpenSession(response.data.data);
}

/** Checks in on the server first; the clock on screen only starts once that worked. */
export async function checkIn(): Promise<Date> {
  const userId = apiService.getCurrentUserId();
  if (!userId) throw new ApiError("Please sign in again, then check in.");
  const response = await apiService.startWorkSession({ userId, checkInTime: new Date().toISOString() });
  const session = sessionService.startSession();
  sessionService.setApiSessionId(response.data.sessionId);
  await window.electronAPI?.setCheckedIn?.();
  return session.checkInTime;
}
