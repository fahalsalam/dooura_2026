import type { AssignedTask, AssignedProject, PerformanceWeek, LeaveRecord } from "./types";
import { apiService } from "@/services/api";

export function getAssignedTasks(employeeId: number): AssignedTask[] {
  const byEmployee: Record<number, AssignedTask[]> = {
    1: [
      { id: "t1", title: "Retail site handover checklist", projectName: "Retail Fit-out", status: "In Progress", dueDate: "2025-03-15", priority: "high" },
      { id: "t2", title: "M&E coordination meeting", projectName: "Retail Fit-out", status: "Pending", dueDate: "2025-03-18", priority: "medium" },
      { id: "t3", title: "Snagging list review", projectName: "Retail Fit-out", status: "Completed", dueDate: "2025-03-10", priority: "low" },
    ],
    2: [
      { id: "t4", title: "Office floor installation schedule", projectName: "Office Refurb", status: "In Progress", dueDate: "2025-03-20", priority: "high" },
      { id: "t5", title: "Subcontractor site access", projectName: "Office Refurb", status: "Pending", dueDate: "2025-03-22", priority: "medium" },
    ],
    3: [
      { id: "t6", title: "FF&E specification update", projectName: "Retail Fit-out", status: "In Progress", dueDate: "2025-03-16", priority: "medium" },
    ],
  };
  return byEmployee[employeeId] ?? [];
}

export async function getAssignedTasksApi(employeeId: number): Promise<AssignedTask[]> {
  const response = await apiService.authenticatedRequest<any>(
    `/getAssignedTasks?userId=${employeeId}`,
    { method: "GET" }
  );

  if (!response?.success || !Array.isArray(response.data)) {
    return [];
  }

  return response.data.map((item: any, index: number): AssignedTask => {
    const statusRaw = String(item.Status ?? item.status ?? "pending").toLowerCase();
    const status =
      statusRaw === "in-progress"
        ? "In Progress"
        : statusRaw === "completed" || statusRaw === "done"
        ? "Completed"
        : statusRaw === "to-do" || statusRaw === "planned" || statusRaw === "pending"
        ? "Pending"
        : "Pending";

    const priorityRaw = String(item.Priority ?? item.priority ?? "medium").toLowerCase();
    const priority: AssignedTask["priority"] =
      priorityRaw === "high" ? "high" : priorityRaw === "low" ? "low" : "medium";

    return {
      id: String(item.TaskAID ?? item.TaskID ?? item.taskId ?? `task-${index}`),
      title: String(item.Title ?? item.title ?? "Untitled task"),
      projectName: String(item.ProjectName ?? item.projectName ?? `Project ${item.ProjectID ?? ""}`),
      status,
      dueDate: String(item.DueDate ?? item.dueDate ?? new Date().toISOString()),
      priority,
    };
  });
}

export function getAssignedProjects(employeeId: number): AssignedProject[] {
  const byEmployee: Record<number, AssignedProject[]> = {
    1: [
      { id: "p1", name: "Retail Fit-out", role: "Project Manager", progress: 78, status: "Active" },
    ],
    2: [
      { id: "p2", name: "Office Refurb", role: "Site Supervisor", progress: 45, status: "Active" },
    ],
    3: [
      { id: "p3", name: "Retail Fit-out", role: "Interior Designer", progress: 78, status: "Active" },
    ],
  };
  return byEmployee[employeeId] ?? [];
}

export function getPerformanceWeeks(employeeId: number): PerformanceWeek[] {
  const base = [
    { week: "Week 1", hours: 38, tasksCompleted: 4, productivity: 72 },
    { week: "Week 2", hours: 40, tasksCompleted: 5, productivity: 85 },
    { week: "Week 3", hours: 42, tasksCompleted: 6, productivity: 88 },
    { week: "Week 4", hours: 36, tasksCompleted: 3, productivity: 70 },
    { week: "Week 5", hours: 40, tasksCompleted: 5, productivity: 82 },
  ];
  return base;
}

export function getLeaveRecords(employeeId: number): LeaveRecord[] {
  const byEmployee: Record<number, LeaveRecord[]> = {
    1: [
      { id: "l1", type: "Annual", startDate: "2025-01-06", endDate: "2025-01-10", days: 5, status: "Approved" },
      { id: "l2", type: "Sick", startDate: "2025-02-14", endDate: "2025-02-15", days: 2, status: "Approved" },
    ],
    2: [
      { id: "l3", type: "Annual", startDate: "2025-02-01", endDate: "2025-02-05", days: 5, status: "Approved" },
    ],
    5: [
      { id: "l4", type: "On Leave", startDate: "2025-03-01", endDate: "2025-03-14", days: 10, status: "Approved" },
    ],
  };
  return byEmployee[employeeId] ?? [];
}
