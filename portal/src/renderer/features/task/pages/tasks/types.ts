import { Task, TaskStatus } from "@/types/task";

export interface TasksPageProps {
  // Add any props if needed in the future
}

export { Task, TaskStatus };

export type TaskFilterStatus = TaskStatus | "all";

