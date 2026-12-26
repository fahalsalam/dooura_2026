import type { AdminTask, AdminTaskStatus } from "@/types/adminTask";
import type { Task, TaskAssignee, TaskStatus } from "@/types/task";

function mapAdminStatusToTaskStatus(status: AdminTaskStatus): TaskStatus {
  switch (status) {
    case "in-progress":
      return "in-progress";
    case "on-review":
    case "re-work":
      return "review";
    case "completed":
    case "cancelled":
      return "done";
    case "on-hold":
    case "pending":
    default:
      return "backlog";
  }
}

export function mapAdminTaskToTask(admin: AdminTask): Task {
  const assignee: TaskAssignee = {
    id: admin.assigneeId != null ? String(admin.assigneeId) : "",
    name: admin.assigneeName?.trim() ? admin.assigneeName : "Unassigned",
    email: admin.assigneeEmail ?? undefined,
    avatar: undefined,
  };

  const totalMs =
    admin.timeAnalytics?.totalTimeSpent != null
      ? admin.timeAnalytics.totalTimeSpent * 60 * 1000
      : 0;

  const descriptionParts = [admin.description, admin.notes].filter(
    (s) => typeof s === "string" && s.trim().length > 0
  ) as string[];

  return {
    id: admin.id,
    title: admin.title,
    description: descriptionParts.join("\n\n") || "",
    status: mapAdminStatusToTaskStatus(admin.status),
    assignee,
    priority: admin.priority,
    createdDate: admin.createdAt,
    dueDate: admin.dueDate ?? undefined,
    totalTimeSpent: totalMs,
    currentTimerStart: admin.timeAnalytics?.lastActivity ?? undefined,
    isTimerRunning: Boolean(admin.timeAnalytics?.isActive),
    tags: admin.tags?.length ? admin.tags : undefined,
    creatorName: admin.createdByName?.trim() ? admin.createdByName : undefined,
  };
}
