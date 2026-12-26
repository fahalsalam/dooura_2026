import type { Task, TaskStatus } from "@/types/task";
import type { AdminTask, AdminTaskFilters } from "@/types/adminTask";
import { getAssignedTasks, patchAssignedTaskStatus } from "../pages/tasks/service";
import { AdminTaskService } from "../pages/task-management/service";

export async function fetchAssignedTasksByUser(userId: number): Promise<Task[]> {
  return getAssignedTasks(userId);
}

export async function patchAssignedTaskStatusById(input: {
  taskId: string;
  status: TaskStatus;
}): Promise<void> {
  await patchAssignedTaskStatus(input.taskId, input.status);
}

export async function fetchFilteredAdminTasks(
  filters: AdminTaskFilters
): Promise<AdminTask[]> {
  return AdminTaskService.getFilteredTasks(filters);
}

export async function updateAdminTaskStatus(input: {
  taskId: string;
  status: AdminTask["status"];
}): Promise<void> {
  await AdminTaskService.updateTask(input.taskId, { status: input.status });
}
