import type { AttendanceEntry } from "@/pages/Reports/api";

/** One work-session row, straight from the attendance register endpoint. */
export type AttendanceRow = AttendanceEntry;

/** Tabs are derived from the live data, not fabricated states. */
export type AttendanceStatusFilter = "all" | "working" | "checked-out";
