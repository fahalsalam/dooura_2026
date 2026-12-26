import { Task, TaskStatus } from "@/types/task";
import { TaskFilterStatus } from "./types";

export function filterTasks(
  tasks: Task[],
  searchTerm: string,
  filterStatus: TaskFilterStatus
): Task[] {
  let filtered = [...tasks];

  // Filter by search term
  if (searchTerm) {
    const searchLower = searchTerm.toLowerCase();
    filtered = filtered.filter(
      (task) =>
        task.title.toLowerCase().includes(searchLower) ||
        task.description.toLowerCase().includes(searchLower) ||
        task.assignee.name.toLowerCase().includes(searchLower) ||
        task.tags?.some((tag) => tag.toLowerCase().includes(searchLower))
    );
  }

  // Filter by status
  if (filterStatus !== "all") {
    filtered = filtered.filter((task) => task.status === filterStatus);
  }

  return filtered;
}

export function buildErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "Failed to load tasks. Please try again.";
}

export function validateTaskStatus(status: string): status is TaskStatus {
  return ["backlog", "in-progress", "review", "done"].includes(status);
}

export function fixInvalidTaskStatus(task: any): Task {
  if (!validateTaskStatus(task.status)) {
    console.log(
      "Fixing invalid status for task:",
      task.id,
      "from",
      task.status,
      "to backlog"
    );
    task.status = "backlog";
  }
  return {
    ...task,
    createdDate: new Date(task.createdDate),
    dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
  };
}

