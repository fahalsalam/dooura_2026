import type { ProjectLogEntry } from "../../api/projectManagementApi";

const DAY = 24 * 3600 * 1000;

/** Timers that were started and not paused or stopped since. One forgotten for a day no longer counts, as in the time totals. */
export function runningNow(entries: ProjectLogEntry[], now: number): ProjectLogEntry[] {
  const latest = new Map<string, ProjectLogEntry>();
  for (const entry of entries) {
    if (!entry.eventType.startsWith("Timer") || entry.taskId == null) continue;
    const key = `${entry.taskId}-${entry.actorId}`;
    const known = latest.get(key);
    if (!known || entry.occurredAt > known.occurredAt) latest.set(key, entry);
  }
  return Array.from(latest.values())
    .filter((entry) => entry.eventType === "TimerStart" && now - entry.occurredAt.getTime() < DAY)
    .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
}
