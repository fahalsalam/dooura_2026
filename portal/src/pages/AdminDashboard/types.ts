export interface DashboardMetrics {
  totalEmployees: number;
  activeSessions: number;
  completedTasks: number;
  productivityScore: number;
  averageWorkHours: number;
  onTimeRate: number;
}

export interface EmployeePerformance {
  id: string;
  name: string;
  role: string;
  productivity: number;
  tasksCompleted: number;
  workHours: number;
  status: "active" | "break" | "offline";
  /** Team or department for team-wise grouping */
  team?: string;
}

export interface CheckInOutInfo {
  totalCheckIns: number;
  totalCheckOuts: number;
  lateArrivals: number;
  earlyDepartures: number;
  averageWorkHours: number;
  onTimeRate: number;
}

export interface EmployeeCheckInOut {
  id: string;
  name: string;
  role: string;
  checkInTime: string;
  checkOutTime: string | null;
  status: "checked-in" | "checked-out" | "on-break";
  workDuration: string;
  isLate: boolean;
  isEarly: boolean;
}

export type ActivityType =
  | "project"
  | "task"
  | "checkin"
  | "system"
  | "general";

export interface ActivityEvent {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: string;
  actor: string;
  status?: "success" | "warning" | "info";
}

export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskStatus = "pending" | "in-progress" | "completed" | "overdue";

export interface Task {
  id: string;
  title: string;
  description: string;
  assignee: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  progress: number;
  category: string;
  /** True when the user has started the task timer (currently tracking time on this task) */
  timerStarted?: boolean;
}

export interface TaskOverview {
  todayTasks: Task[];
  overdueTasks: Task[];
  totalTasks: number;
  completedToday: number;
  overdueCount: number;
}

