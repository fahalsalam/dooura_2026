import { Task, TaskStatus } from "@/types/task";
import type { AdminTask } from "@/types/adminTask";

export interface TaskManagementProps {
  onViewTask?: (task: AdminTask) => void;
}

export type TaskManagementRef = {
  openCreateDialog: () => void;
  openEditDialog: (task: AdminTask) => void;
  deleteTask: (taskId: string) => void;
};

export type TasksPageProps = TaskManagementProps;

export { Task, TaskStatus };

export type TaskFilterStatus = TaskStatus | "all";
