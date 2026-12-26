// Types for Project Details components
export interface TeamMember {
  id: string;
  name: string;
  role: string;
  avatar?: string;
  email?: string;
  /** Set when the person is on a project only through this team. */
  team?: string;
  status: "online" | "offline";
}

export interface ProjectTask {
  id: string;
  /**
   * API `TaskID` for `patchTaskStatus` (header `taskId`). `id` is usually `TaskAID`.
   */
  patchTaskId?: string;
  title: string;
  description: string;
  status: "planned" | "to-do" | "in-progress" | "on-review" | "re-work" | "completed" | "overdue";
  /** Status exactly as stored. `status` cannot express "on hold", "cancelled" or a project's own lists. */
  rawStatus?: string;
  /** False when the task has no due date; `dueDate.end` then only repeats the start. */
  hasDueDate?: boolean;
  priority: "low" | "medium" | "high" | "urgent";
  assignee: TeamMember | TeamMember[];
  dueDate: { start: Date; end: Date };
  progress: number;
  labels?: string[];
  subtasks?: ProjectTask[];
  estimatedHours?: number;
  /** Project this task belongs to (for task management by project). */
  projectId?: string;
  /** Display name of the parent project when available from the API. */
  projectName?: string;
}

export interface ProjectNote {
  id: string;
  text: string;
  authorId: number;
  author: string;
  createdAt: Date;
}
