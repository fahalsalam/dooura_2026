import type { TaskDetailSubtaskPayload } from "@/services/task-details-service";

/** Row shape used by TaskDetailsPanel subtask list. */
export type TaskDetailsPanelSubtask = {
  id: string;
  title: string;
  assignee: { id: string; name: string; avatar: string };
  priority: string;
  status: string;
  /** null when API had no due date */
  dueDate: Date | null;
};

export function mapTaskDetailSubtasksToPanel(
  items: TaskDetailSubtaskPayload[]
): TaskDetailsPanelSubtask[] {
  return items.map((s) => ({
    id: s.id,
    title: s.title,
    assignee: {
      id: "",
      name: s.assigneeName ?? "—",
      avatar: "",
    },
    priority: s.priority,
    status: s.status,
    dueDate: s.dueDate,
  }));
}
