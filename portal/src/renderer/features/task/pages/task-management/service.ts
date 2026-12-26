import { AdminTask, AdminTaskFilters, CreateAdminTaskRequest, UpdateAdminTaskRequest } from "@/types/adminTask";
import { taskManagementApi, CreateTaskRequest, UpdateTaskRequest, ApiTask } from "@/services/task-management-api";

// Map API task to AdminTask
function mapApiTaskToAdminTask(apiTask: ApiTask): AdminTask {
  return {
    id: apiTask.taskID.toString(),
    title: apiTask.tasktitle,
    description: apiTask.taskDescription,
    status: mapApiStatusToAdminStatus(apiTask.taskstatus),
    priority: mapApiPriorityToAdminPriority(apiTask.taskPriority),
    assigneeId: apiTask.taskAssigneID || null,
    assigneeName: apiTask.assigneeName || null,
    assigneeEmail: null, // API doesn't provide email
    createdBy: apiTask.created_by || 0,
    createdByName: "", // API doesn't provide creator name
    createdAt: new Date(apiTask.created_at),
    updatedAt: new Date(apiTask.created_at), // API doesn't provide updatedAt
    dueDate: apiTask.due_date ? new Date(apiTask.due_date) : null,
    estimatedHours: apiTask.estimated_hours || null,
    actualHours: apiTask.actual_hours || null,
    tags: [], // API doesn't provide tags
    notes: apiTask.notes || "",
    attachments: [], // API doesn't provide attachments
    timeEntries: [], // API doesn't provide time entries
    timeAnalytics: {
      taskId: apiTask.taskID.toString(),
      totalTimeSpent: 0,
      estimatedTime: apiTask.estimated_hours ? apiTask.estimated_hours * 60 : null,
      timeEfficiency: null,
      averageSessionDuration: 0,
      totalSessions: 0,
      timeThisWeek: 0,
      timeToday: 0,
      lastActivity: null,
      isActive: false,
    },
  };
}

// Map AdminTask status to API status
function mapAdminStatusToApiStatus(status: AdminTask["status"]): string {
  const statusMap: Record<AdminTask["status"], string> = {
    pending: "pending",
    "in-progress": "in-progress",
    "on-review": "on-review",
    "re-work": "re-work",
    completed: "completed",
    cancelled: "cancelled",
    "on-hold": "on-hold",
  };
  return statusMap[status] || "pending";
}

// Map API status to AdminTask status
function mapApiStatusToAdminStatus(status: string): AdminTask["status"] {
  const normalized = status.toLowerCase().trim().replace(/\s+/g, "-");
  const statusMap: Record<string, AdminTask["status"]> = {
    pending: "pending",
    "to-do": "pending",
    todo: "pending",
    planned: "pending",
    "in-progress": "in-progress",
    "on-review": "on-review",
    review: "on-review",
    "re-work": "re-work",
    rework: "re-work",
    completed: "completed",
    cancelled: "cancelled",
    "on-hold": "on-hold",
  };
  return statusMap[normalized] || "pending";
}

// Map AdminTask priority to API priority
function mapAdminPriorityToApiPriority(priority: AdminTask["priority"]): string {
  return priority;
}

// Map API priority to AdminTask priority
function mapApiPriorityToAdminPriority(priority: string): AdminTask["priority"] {
  const priorityMap: Record<string, AdminTask["priority"]> = {
    "low": "low",
    "medium": "medium",
    "high": "high",
    "urgent": "urgent",
  };
  return priorityMap[priority.toLowerCase()] || "medium";
}

// AdminTaskService class
export class AdminTaskService {
  /**
   * Get filtered tasks based on filters
   */
  static async getFilteredTasks(filters: AdminTaskFilters): Promise<AdminTask[]> {
    try {
      // For now, get all tasks and filter client-side
      // TODO: Implement server-side filtering when API supports it
      const response = await taskManagementApi.getTasks();
      
      if (!response.success || !response.data) {
        return [];
      }

      let tasks = (response.data as ApiTask[]).map(mapApiTaskToAdminTask);

      // Apply client-side filters
      if (filters.status && filters.status !== "all") {
        tasks = tasks.filter((task) => task.status === filters.status);
      }

      if (filters.priority && filters.priority !== "all") {
        tasks = tasks.filter((task) => task.priority === filters.priority);
      }

      if (filters.assigneeId && filters.assigneeId !== "all") {
        if (filters.assigneeId === "unassigned") {
          tasks = tasks.filter((task) => task.assigneeId === null);
        } else {
          tasks = tasks.filter((task) => task.assigneeId === filters.assigneeId);
        }
      }

      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        tasks = tasks.filter(
          (task) =>
            task.title.toLowerCase().includes(searchLower) ||
            task.description.toLowerCase().includes(searchLower)
        );
      }

      return tasks;
    } catch (error) {
      console.error("Failed to get filtered tasks:", error);
      return [];
    }
  }

  /**
   * Create a new task
   */
  static async createTask(task: CreateAdminTaskRequest): Promise<void> {
    try {
      const createRequest: CreateTaskRequest = {
        tasktitle: task.title,
        taskDescription: task.description,
        taskstatus: "pending",
        taskPriority: task.priority,
        taskAssigneID: task.assigneeId || 0,
        due_date: task.dueDate || null,
        estimated_hours: task.estimatedHours || 0,
        actual_hours: 0,
        notes: task.notes || "",
        created_by: 0, // TODO: Get from current user context
      };

      await taskManagementApi.createTask(createRequest);
    } catch (error) {
      console.error("Failed to create task:", error);
      throw error;
    }
  }

  /**
   * Update an existing task
   */
  static async updateTask(
    taskId: string,
    updates: Partial<UpdateAdminTaskRequest>
  ): Promise<void> {
    try {
      // First, get the current task to merge updates
      const response = await taskManagementApi.getTask(parseInt(taskId));
      
      if (!response.success || !response.data) {
        throw new Error("Task not found");
      }

      const currentTask = response.data as ApiTask;
      
      const updateRequest: UpdateTaskRequest = {
        tasktitle: updates.title || currentTask.tasktitle,
        taskDescription: updates.description || currentTask.taskDescription,
        taskstatus: updates.status
          ? mapAdminStatusToApiStatus(updates.status)
          : currentTask.taskstatus,
        taskPriority: updates.priority
          ? mapAdminPriorityToApiPriority(updates.priority)
          : currentTask.taskPriority,
        taskAssigneID: updates.assigneeId !== undefined ? (updates.assigneeId || 0) : currentTask.taskAssigneID,
        due_date: updates.dueDate !== undefined ? updates.dueDate : currentTask.due_date,
        estimated_hours: updates.estimatedHours !== undefined ? (updates.estimatedHours || null) : currentTask.estimated_hours,
        actual_hours: updates.actualHours !== undefined ? (updates.actualHours || null) : currentTask.actual_hours || null,
        notes: updates.notes !== undefined ? updates.notes : currentTask.notes,
      };

      await taskManagementApi.updateTask(parseInt(taskId), updateRequest);
    } catch (error) {
      console.error("Failed to update task:", error);
      throw error;
    }
  }

  /**
   * Delete a task
   */
  static async deleteTask(taskId: string): Promise<void> {
    try {
      await taskManagementApi.deleteTask(parseInt(taskId));
    } catch (error) {
      console.error("Failed to delete task:", error);
      throw error;
    }
  }
}
