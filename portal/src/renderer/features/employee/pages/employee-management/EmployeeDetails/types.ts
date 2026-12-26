export interface AssignedTask {
  id: string;
  title: string;
  projectName: string;
  status: string;
  dueDate: string;
  priority: "low" | "medium" | "high";
}

export interface AssignedProject {
  id: string;
  name: string;
  role: string;
  progress: number;
  status: string;
}

export interface PerformanceWeek {
  week: string;
  hours: number;
  tasksCompleted: number;
  productivity: number;
}

export interface LeaveRecord {
  id: string;
  type: string;
  startDate: string;
  endDate: string;
  days: number;
  status: string;
}
