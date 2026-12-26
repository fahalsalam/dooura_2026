import { apiService } from "@/services/api";
import { API_CONFIG } from "@/services/api-config";
import { ApiUsersResponse } from "./types";
import { mapApiUserToEmployee, buildCreateUserPayload, buildUpdateUserPayload } from "./utils";
import type { TeamWithDetails } from "./utils";
import type { Employee } from "./types";
import type {
    CreateTeamRequest,
    TeamApi,
    UpdateTeamRequest,
} from "@/services/api";

export const getEmployees = async () => {
    const response = await apiService.authenticatedRequest<ApiUsersResponse>(
        API_CONFIG.USERS.LIST,
        { method: "GET" }
    );

    if (!response.success) {
        throw new Error(response.message || "Failed to load employees.");
    }

    return (response.data || []).map(mapApiUserToEmployee);
};

export const createEmployee = async (
    employee: Omit<Employee, "id">,
    portalUserEmail: string,
    portalPassword: string
) => {
    const payload = buildCreateUserPayload(employee, portalUserEmail, portalPassword);
    const response = await apiService.createUser(payload);

    if (!response.success) {
        throw new Error(response.message || "Failed to create employee.");
    }

    return response;
};

export const updateEmployee = async (
    userId: number,
    employee: Omit<Employee, "id">,
    portalUserEmail: string,
    portalPassword: string
) => {
    const payload = buildUpdateUserPayload(employee, portalUserEmail, portalPassword);
    const response = await apiService.updateUser(userId, payload);

    if (!response.success) {
        throw new Error(response.message || "Failed to update employee.");
    }

    return response;
};

/** Deactivating blocks portal sign-in and keeps the record and its history. */
export const setEmployeeActive = async (userId: number, isActive: boolean) => {
    const response = await apiService.authenticatedRequest<{ success: boolean; message?: string }>(
        API_CONFIG.USERS.SET_ACTIVE,
        { method: "DELETE", headers: { userId: String(userId), isActive: String(isActive) } }
    );
    if (!response.success) {
        throw new Error(response.message || "The employee could not be updated.");
    }
};

const parseTeamEmployees = (employeesJson: string): Employee[] => {
    try {
        const parsed = JSON.parse(employeesJson) as Partial<Employee>[];
        return (parsed || []).map((e) => ({
            id: Number(e.id),
            name: String(e.name ?? ""),
            email: String(e.email ?? ""),
            phone: String(e.phone ?? ""),
            position: String(e.position ?? ""),
            department: String(e.department ?? ""),
            team: (e.team as any) ? String(e.team) : undefined,
            status: (e.status as any) ?? "inactive",
            hireDate: String(e.hireDate ?? ""),
            hourlyRate: e.hourlyRate ? Number(e.hourlyRate) : undefined,
        })) as Employee[];
    } catch {
        return [];
    }
};

export const getTeams = async (): Promise<TeamWithDetails[]> => {
    const response = await apiService.getAllTeams();

    if (!response.success) {
        throw new Error(response.message || "Failed to load teams.");
    }

    const teams = (response.data || []).map((team: TeamApi) => {
        const employees = parseTeamEmployees(team.employees);
        const departments = [...new Set(employees.map((e) => e.department).filter(Boolean))];
        const rawManager =
            (team as TeamApi & Record<string, unknown>).managerId ??
            (team as TeamApi & Record<string, unknown>).ManagerId;
        const parsedManager = Number(rawManager);
        const managerId =
            Number.isFinite(parsedManager) && parsedManager > 0
                ? parsedManager
                : undefined;
        const managerNameRaw =
            team.managerName ??
            (team as TeamApi & Record<string, unknown>).ManagerName;
        const managerFromMembers = managerId
            ? employees.find((e) => e.id === managerId)
            : undefined;

        return {
            teamId: team.teamId,
            name: team.name,
            employees,
            activeCount: employees.filter((e) => e.status === "active").length,
            departments,
            managerId,
            managerName:
                (typeof managerNameRaw === "string" && managerNameRaw.trim()
                    ? managerNameRaw.trim()
                    : undefined) || managerFromMembers?.name,
            isActive: team.isActive !== false,
        } as TeamWithDetails;
    });

    return teams;
};

export const createTeam = async (
    teamName: string,
    memberIds: number[],
    managerId: number
) => {
    // postTeam CreateTeamRequest: { teamName, memberIds, managerId }
    const request: CreateTeamRequest = {
        teamName,
        memberIds,
        managerId,
    };
    const response = await apiService.createTeam(request);

    if (!response.success) {
        throw new Error(response.message || "Failed to create team.");
    }

    return response;
};

export const updateTeam = async (
    teamId: number,
    teamName: string,
    memberIds: number[],
    managerId?: number | null
) => {
    // putTeam UpdateTeamRequest: { teamName, memberIds, managerId? }
    const request: UpdateTeamRequest = {
        teamName,
        memberIds,
        ...(managerId != null ? { managerId } : {}),
    };
    const response = await apiService.updateTeam(teamId, request);

    if (!response.success) {
        throw new Error(response.message || "Failed to update team.");
    }

    return response;
};

export const deactivateTeam = async (teamId: number, isActive = false) => {
    const response = await apiService.deactivateTeam(teamId, isActive);

    if (!response.success) {
        throw new Error(response.message || "Failed to update team status.");
    }

    return response;
};
