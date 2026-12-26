import { apiService } from "@/services/api";
import { API_CONFIG } from "@/services/api-config";
import type { CreateTeamRequest, CreateUserData } from "@/services/api";
import type { AssignedTask } from "@/renderer/features/employee/pages/employee-management/EmployeeDetails/types";
import type { Employee } from "@/renderer/features/employee/pages/employee-management/types";
import {
  createEmployee as createEmployeeService,
  createTeam as createTeamService,
  deactivateTeam as deactivateTeamService,
  getEmployees,
  getTeams,
  updateEmployee as updateEmployeeService,
  updateTeam as updateTeamService,
} from "@/renderer/features/employee/pages/employee-management/service";

export interface ScreenshotRecord {
  screenshotId: number;
  userId: number;
  sessionId: number;
  fileName: string;
  blobUrl: string;
  fileSize: number;
  captureTime: string;
  uploadTime: string;
  createdAt: string;
}

export interface ScreenshotResponse {
  screenshots: ScreenshotRecord[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
}

export interface TopApplication {
  applicationName: string;
  fileCategory: string;
  totalMinutesUsed: number;
  totalActivityCount: number;
  lastUsed: string;
  projects: {
    project: string;
    minutesUsed: number;
    activityCount: number;
    lastUsed: string;
  }[];
}

export interface IdlePeriod {
  idleStart: string;
  idleEnd: string | null;
  idleDurationSeconds: number;
}

export interface SystemIdleLogs {
  summary: {
    totalIdlePeriods: number;
    totalIdleMinutes: number;
    averageIdleMinutes: number;
    longestIdleMinutes: number;
    shortestIdleMinutes: number;
    firstIdleStart: string | null;
    lastIdleEnd: string | null;
  };
  idlePeriods: IdlePeriod[];
}

export interface ActivityLogResponse {
  success: boolean;
  message: string;
  data: {
    topApplications: TopApplication[];
    systemIdleLogs: SystemIdleLogs;
    recentActivity: unknown[];
    sessionSummary: unknown;
  };
}

export type TeamWithDetails =
  import("@/renderer/features/employee/pages/employee-management/utils").TeamWithDetails;

export async function fetchEmployees(): Promise<Employee[]> {
  return getEmployees();
}

export async function fetchTeams(): Promise<TeamWithDetails[]> {
  return getTeams();
}

export async function createEmployee(input: {
  employee: Omit<Employee, "id">;
  portalUserEmail: string;
  portalPassword: string;
}): Promise<CreateUserData> {
  const response = await createEmployeeService(
    input.employee,
    input.portalUserEmail,
    input.portalPassword
  );
  // Pass the VRILIX-login outcome up: creating the Dooura row can succeed while
  // the central login does not, and the admin has to be told.
  return response.data;
}

export async function updateEmployee(input: {
  userId: number;
  employee: Omit<Employee, "id">;
  portalUserEmail: string;
  portalPassword: string;
}): Promise<CreateUserData> {
  const response = await updateEmployeeService(
    input.userId,
    input.employee,
    input.portalUserEmail,
    input.portalPassword
  );
  // Editing now syncs to VRILIX too, and can fail on its own — surface it.
  return response.data;
}

export async function createTeam(input: CreateTeamRequest): Promise<void> {
  await createTeamService(input.teamName, input.memberIds, input.managerId);
}

export async function updateTeam(input: {
  teamId: number;
  teamName: string;
  memberIds: number[];
  managerId?: number | null;
}): Promise<void> {
  await updateTeamService(
    input.teamId,
    input.teamName,
    input.memberIds,
    input.managerId
  );
}

export async function deactivateTeam(input: {
  teamId: number;
  isActive?: boolean;
}): Promise<void> {
  await deactivateTeamService(input.teamId, input.isActive ?? false);
}

export async function fetchAssignedTasksByEmployee(
  employeeId: number
): Promise<AssignedTask[]> {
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

export async function fetchUserReportScreenshots(
  userId: number,
  pageNumber: number,
  pageSize: number
): Promise<ScreenshotResponse> {
  const endpoint = API_CONFIG.SCREENSHOTS.USER(userId, pageNumber, pageSize);
  return apiService.authenticatedRequest<ScreenshotResponse>(endpoint, { method: "GET" });
}

export async function fetchUserReportActivityLogs(
  deviceName: string,
  minutesBack: number
): Promise<ActivityLogResponse> {
  const endpoint = API_CONFIG.ANALYTICS.REALTIME_ACTIVITY(deviceName, minutesBack);
  return apiService.authenticatedRequest<ActivityLogResponse>(endpoint, { method: "GET" });
}
