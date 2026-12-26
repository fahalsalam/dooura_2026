import type { AdminTaskStatus } from "@/types/adminTask";

/** Status order used in tabs, menus and sorting. */
export const TASK_STATUSES: AdminTaskStatus[] = [
  "pending",
  "in-progress",
  "on-review",
  "re-work",
  "on-hold",
  "completed",
  "cancelled",
];

export const TASK_STATUS_META: Record<AdminTaskStatus, { label: string; dot: string }> = {
  pending: { label: "To do", dot: "bg-neutral-mark" },
  "in-progress": { label: "In progress", dot: "bg-brand" },
  "on-review": { label: "In review", dot: "bg-warning" },
  "re-work": { label: "Rework", dot: "bg-destructive" },
  "on-hold": { label: "On hold", dot: "bg-muted-foreground" },
  completed: { label: "Completed", dot: "bg-success" },
  cancelled: { label: "Cancelled", dot: "bg-border" },
};

/** The database holds several spellings ("InProgress", "in-progress", "To Do"…). */
export function normalizeTaskStatus(raw?: string | null): AdminTaskStatus {
  switch (String(raw ?? "").toLowerCase().replace(/[^a-z]/g, "")) {
    case "inprogress":
      return "in-progress";
    case "onreview":
    case "inreview":
    case "review":
      return "on-review";
    case "rework":
      return "re-work";
    case "completed":
    case "done":
      return "completed";
    case "cancelled":
    case "canceled":
      return "cancelled";
    case "onhold":
      return "on-hold";
    default:
      return "pending";
  }
}

export const isClosedStatus = (status: AdminTaskStatus) => status === "completed" || status === "cancelled";
