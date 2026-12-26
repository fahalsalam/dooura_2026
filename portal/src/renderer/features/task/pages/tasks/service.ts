import { Task, TaskPriority, TaskStatus } from "@/types/task";
import { apiService } from "@/services/api";

function mapApiStatusToTaskStatus(status: unknown): TaskStatus {
  const normalized = String(status ?? "").toLowerCase();
  if (normalized === "in-progress" || normalized === "in progress") return "in-progress";
  if (normalized === "review") return "review";
  if (normalized === "completed" || normalized === "done") return "done";
  if (normalized === "to-do" || normalized === "todo" || normalized === "planned" || normalized === "pending")
    return "backlog";
  return "backlog";
}

function mapApiPriorityToTaskPriority(priority: unknown): TaskPriority {
  const normalized = String(priority ?? "").toLowerCase();
  if (normalized === "low") return "low";
  if (normalized === "high") return "high";
  if (normalized === "urgent") return "urgent";
  return "medium";
}

function parseDetailsJson(detailsJson: unknown): { tags: string[] } {
  try {
    if (typeof detailsJson !== "string" || !detailsJson.trim()) {
      return { tags: [] };
    }
    const parsed = JSON.parse(detailsJson);
    return {
      tags: Array.isArray(parsed.tags) ? parsed.tags.map((t: unknown) => String(t)) : [],
    };
  } catch {
    return { tags: [] };
  }
}

export const getAssignedTasks = async (userId: number | string): Promise<Task[]> => {
  const response = await apiService.authenticatedRequest<any>(
    `/getAssignedTasks?userId=${userId}`,
    { method: "GET" }
  );

  if (!response?.success || !Array.isArray(response.data)) {
    return [];
  }

  const userData = apiService.getUserData();

  return response.data.map((item: any, index: number): Task => {
    const details = parseDetailsJson(item.DetailsJson ?? item.detailsJson);
    const taskId = item.TaskAID ?? item.TaskID ?? item.taskId ?? item.id ?? `task-${index}`;
    const projectLabel = item.ProjectName ?? item.projectName;
    const projectIdRaw =
      item.ProjectID ?? item.projectId ?? item.ProjectId ?? item.projectID;
    return {
      id: String(taskId),
      title: String(item.Title ?? item.title ?? "Untitled task"),
      description: String(item.Description ?? item.description ?? ""),
      projectName:
        projectLabel != null && String(projectLabel).trim() !== ""
          ? String(projectLabel)
          : undefined,
      projectId:
        projectIdRaw != null && String(projectIdRaw).trim() !== ""
          ? String(projectIdRaw)
          : undefined,
      status: mapApiStatusToTaskStatus(item.Status ?? item.status),
      assignee: {
        id: String(userData?.userId ?? ""),
        name: String(userData?.userName ?? "Assigned user"),
        avatar: "",
        email: userData?.email ?? "",
      },
      priority: mapApiPriorityToTaskPriority(item.Priority ?? item.priority),
      createdDate: new Date(item.CreatedAt ?? item.createdAt ?? Date.now()),
      dueDate: item.DueDate || item.dueDate ? new Date(item.DueDate ?? item.dueDate) : undefined,
      totalTimeSpent: 0,
      isTimerRunning: false,
      tags: details.tags,
    };
  });
};

// Backward-compatible alias for old callers
export const getTasks = async (): Promise<Task[]> => {
  const userData = apiService.getUserData();
  const userId = userData?.userId;
  if (userId == null) return [];
  return getAssignedTasks(userId);
};

export const createTask = async (task: Omit<Task, "id">): Promise<Task> => {
  // TODO: Implement actual API call
  throw new Error("Not implemented");
};

export const updateTask = async (
  taskId: string,
  updates: Partial<Task>
): Promise<Task> => {
  // TODO: Implement actual API call
  throw new Error("Not implemented");
};

const mapTaskStatusToApiStatus = (status: TaskStatus): string => {
  const map: Record<TaskStatus, string> = {
    backlog: "to-do",
    "in-progress": "in-progress",
    review: "review",
    done: "completed",
  };
  return map[status];
};

export const patchAssignedTaskStatus = async (
  taskId: string,
  status: TaskStatus
): Promise<void> => {
  const userId = Number(apiService.getUserData()?.userId ?? 0);
  if (!userId) throw new Error("No logged-in user found.");

  const response = await apiService.authenticatedRequest<any>("/patchTaskStatus", {
    method: "PATCH",
    headers: {
      taskId: String(taskId),
    },
    body: JSON.stringify({
      status: mapTaskStatusToApiStatus(status),
      actorUserId: userId,
    }),
  });

  if (!response?.success) {
    throw new Error(response?.message || "Failed to update task status.");
  }
};

export const deleteTask = async (taskId: string): Promise<void> => {
  // TODO: Implement actual API call
  throw new Error("Not implemented");
};

