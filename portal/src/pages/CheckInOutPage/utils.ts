import type { AttendanceRow, AttendanceStatusFilter } from "./types";

/** A session with no check-out time is still in progress. */
export function isWorking(row: AttendanceRow): boolean {
  return !row.checkOutTime;
}

export function filterAttendanceRows(
  rows: AttendanceRow[],
  search: string,
  status: AttendanceStatusFilter
): AttendanceRow[] {
  const q = search.trim().toLowerCase();
  return rows.filter((row) => {
    if (status === "working" && !isWorking(row)) return false;
    if (status === "checked-out" && isWorking(row)) return false;
    if (q && !row.userName.toLowerCase().includes(q)) return false;
    return true;
  });
}

/** Pill styling, keyed off whether the session is still open — no invented states. */
export function statusTone(row: AttendanceRow): { label: string; dot: string; badge: string } {
  if (isWorking(row)) {
    return {
      label: "Working",
      dot: "bg-emerald-500",
      badge:
        "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    };
  }
  return { label: "Checked out", dot: "bg-slate-400", badge: "bg-muted text-muted-foreground" };
}
