// Every task of the company. Company admins only.
import { useQuery } from "react-query";
import { differenceInCalendarDays, format } from "date-fns";
import type { AdminTaskPriority, AdminTaskStatus } from "@/types/adminTask";
import { isClosedStatus, normalizeTaskStatus } from "@/lib/taskStatus";
import { apiClient } from "./api-client";

interface CompanyTaskDto {
  taskAid: number;
  taskId: number;
  title: string | null;
  projectId: number | null;
  projectName: string | null;
  status: string | null;
  priority: string | null;
  dueDate: string | null;
  estimatedHours: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  assignees: string | null;
  assigneeIds: string | null;
}

export interface CompanyTask {
  /** Business task id: used in routes, status updates and agent activity. */
  taskId: number;
  title: string;
  projectId: number | null;
  projectName: string | null;
  status: AdminTaskStatus;
  priority: AdminTaskPriority | null;
  dueDate: Date | null;
  estimatedHours: number | null;
  createdAt: Date | null;
  assignees: string[];
  assigneeIds: number[];
  overdue: boolean;
}

const PRIORITIES: AdminTaskPriority[] = ["low", "medium", "high", "urgent"];
const toDate = (value: string | null) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

function mapTask(dto: CompanyTaskDto, today: Date): CompanyTask {
  const status = normalizeTaskStatus(dto.status);
  const dueDate = toDate(dto.dueDate);
  const priority = String(dto.priority ?? "").toLowerCase() as AdminTaskPriority;
  return {
    taskId: dto.taskId,
    title: dto.title?.trim() || `Task ${dto.taskId}`,
    projectId: dto.projectId,
    projectName: dto.projectName,
    status,
    priority: PRIORITIES.includes(priority) ? priority : null,
    dueDate,
    estimatedHours: dto.estimatedHours,
    createdAt: toDate(dto.createdAt),
    assignees: dto.assignees ? dto.assignees.split(", ").filter(Boolean) : [],
    assigneeIds: dto.assigneeIds ? dto.assigneeIds.split(",").map(Number) : [],
    overdue: !!dueDate && !isClosedStatus(status) && differenceInCalendarDays(dueDate, today) < 0,
  };
}

export const COMPANY_TASKS_KEY = "company-tasks";

export function useCompanyTasks(enabled = true) {
  return useQuery(
    [COMPANY_TASKS_KEY],
    async () => {
      const response = await apiClient.get<{ data: CompanyTaskDto[] }>("/getCompanyTasks");
      const today = new Date();
      return response.data.data.map((dto) => mapTask(dto, today));
    },
    { enabled, staleTime: 30 * 1000 }
  );
}

export function dueLabel(task: Pick<CompanyTask, "dueDate" | "overdue">): string {
  if (!task.dueDate) return "No due date";
  const days = differenceInCalendarDays(task.dueDate, new Date());
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  const sameYear = task.dueDate.getFullYear() === new Date().getFullYear();
  return format(task.dueDate, sameYear ? "d MMM" : "d MMM yyyy") + (task.overdue ? ", overdue" : "");
}
