import { parseUtc } from "@/lib/utcDate";

/** The same limit as the database view VW_WorkSessionSeconds: after this an open session counts as 0 hours. */
const FORGOTTEN_AFTER_HOURS = 16;

export const isForgotten = (checkInTime: string | null, now = Date.now()) => {
  const start = parseUtc(checkInTime);
  return !!start && now - start.getTime() > FORGOTTEN_AFTER_HOURS * 3600 * 1000;
};

export function sessionStatus(session: { status: string; checkInTime: string | null }, now = Date.now()) {
  if (session.status.toLowerCase() !== "active") return { key: "ended", label: "Checked out", dot: "bg-success" } as const;
  if (isForgotten(session.checkInTime, now)) return { key: "forgotten", label: "Never checked out", dot: "bg-destructive" } as const;
  return { key: "open", label: "Checked in", dot: "bg-brand" } as const;
}
