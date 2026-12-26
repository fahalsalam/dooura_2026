import { TASK_STATUS_META, normalizeTaskStatus } from "./taskStatus";

export interface HistoryRow {
  EventType?: string | null;
  Title?: string | null;
  Summary?: string | null;
  OccurredAt?: string | null;
}

const isClientTimed = (row: HistoryRow) => /^(timer|subtask)/i.test(row.EventType ?? "");
/** For these events the summary holds only the note, comment, meeting or subtask name, so the title has to say what happened. */
const needsTitle = (row: HistoryRow) => isClientTimed(row) || /^(comment|meeting)/i.test(row.EventType ?? "");

/** Label for a stored status, including lists a project added itself. */
export function statusLabel(raw: string): string {
  if (raw === "(none)") return "no status";
  const status = normalizeTaskStatus(raw);
  // A list the project added itself: "client-check" becomes "Client check".
  if (status === "pending" && !/^(to-?do|pending|planned)$/i.test(raw.replace(/[\s_]+/g, "-"))) {
    const words = raw.replace(/[-_]+/g, " ").trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
  }
  return TASK_STATUS_META[status].label;
}

export function describeHistory(row: HistoryRow): string {
  const title = row.Title?.trim() ?? "";
  const summary = row.Summary?.trim() ?? "";
  if (needsTitle(row)) return [title, summary].filter((part, index) => part && (index === 0 || part !== title)).join(": ");
  const moved = /^Status changed from (.+) to (.+)$/.exec(summary);
  if (moved) return `Status changed from ${statusLabel(moved[1])} to ${statusLabel(moved[2])}`;
  return summary || title;
}

/** Timer and subtask events carry the browser's UTC time; everything else carries the server's local time. */
export function parseHistoryTime(row: HistoryRow): Date {
  const value = row.OccurredAt ?? "";
  const hasZone = /(z|[+-]\d\d:\d\d)$/i.test(value);
  return new Date(isClientTimed(row) && !hasZone ? `${value}Z` : value);
}
