import { API_CONFIG } from "@/services/api-config";
import { CreateUserRequest, UpdateUserRequest } from "@/services/api";
import type { RoleDto } from "@/types/role";
import { Employee, ApiUser } from "./types";

/** Shape stored inside API `userDetails` / `userDetailsJson` (stringified JSON). */
export type ParsedUserDetails = {
    portalUserEmail?: string;
    phone?: string;
    department?: string;
    departmentId?: number;
    team?: string;
    status?: Employee["status"];
    hireDate?: string;
    address?: string;
    manager?: string;
    managerId?: number;
    remuneration?: number;
    otherOverheads?: number;
};

export function parseUserDetailsJson(raw: string | null | undefined): ParsedUserDetails {
    if (raw == null || String(raw).trim() === "") return {};
    try {
        const o = JSON.parse(raw) as Record<string, unknown>;
        if (!o || typeof o !== "object") return {};
        const statusRaw = o.status;
        const status: Employee["status"] | undefined =
            statusRaw === "active" || statusRaw === "inactive" || statusRaw === "on-leave"
                ? statusRaw
                : undefined;
        return {
            portalUserEmail:
                typeof o.portalUserEmail === "string" ? o.portalUserEmail : undefined,
            phone: typeof o.phone === "string" ? o.phone : undefined,
            department: typeof o.department === "string" ? o.department : undefined,
            departmentId:
                typeof o.departmentId === "number" && Number.isFinite(o.departmentId)
                    ? o.departmentId
                    : undefined,
            team: typeof o.team === "string" ? o.team : undefined,
            status,
            hireDate: typeof o.hireDate === "string" ? o.hireDate : undefined,
            address: typeof o.address === "string" ? o.address : undefined,
            manager: typeof o.manager === "string" ? o.manager : undefined,
            managerId:
                typeof o.managerId === "number" && Number.isFinite(o.managerId)
                    ? o.managerId
                    : undefined,
            remuneration:
                typeof o.remuneration === "number" && Number.isFinite(o.remuneration)
                    ? o.remuneration
                    : undefined,
            otherOverheads:
                typeof o.otherOverheads === "number" && Number.isFinite(o.otherOverheads)
                    ? o.otherOverheads
                    : undefined,
        };
    } catch {
        return {};
    }
}

function hireDateForForm(isoOrDate: string | undefined): string {
    if (!isoOrDate) return "";
    const d = isoOrDate.includes("T") ? isoOrDate.split("T")[0] : isoOrDate;
    return d.slice(0, 10);
}

// Interior fit-out firm: departments
export const departments = [
    "Project Management",
    "Site Operations",
    "Joinery",
    "M&E",
    "Design & Planning",
    "Commercial",
];

// Interior fit-out firm: positions
export const positions = [
    "Project Manager",
    "Site Supervisor",
    "Site Manager",
    "Joiner",
    "Senior Joiner",
    "Electrician",
    "M&E Technician",
    "Interior Designer",
    "Quantity Surveyor",
    "Estimator",
    "CAD Technician",
    "Procurement Officer",
    "Health & Safety Officer",
];

// Interior fit-out firm: teams (project or workstream based)
export const teams = [
    "Retail Fit-out",
    "Office Refurb",
    "Restaurant & Hospitality",
    "Joinery Workshop",
    "M&E Installations",
];

export const REPORT_BASE_URL = API_CONFIG.BASE_URL.replace(/\/api\/v1\/?$/, "");

export const mapApiUserToEmployee = (user: ApiUser): Employee => {
    const ext = user as ApiUser & { RoleId?: number };
    const details = parseUserDetailsJson(user.userDetailsJson);
    const roleNameRaw =
        (typeof user.roleName === "string" && user.roleName.trim()) ||
        (typeof user.RoleName === "string" && user.RoleName.trim()) ||
        (typeof user.role === "string" && user.role.trim()) ||
        "";
    const roleIdRaw = user.roleId ?? ext.RoleId;
    const hasNumericRoleId =
        roleIdRaw != null && Number.isFinite(Number(roleIdRaw));

    const hasRemunerationBreakdown =
        details.remuneration != null || details.otherOverheads != null;
    const remuneration = hasRemunerationBreakdown
        ? details.remuneration
        : user.hourlyRate != null && Number.isFinite(Number(user.hourlyRate))
          ? Number(user.hourlyRate)
          : undefined;
    const otherOverheads = hasRemunerationBreakdown ? details.otherOverheads : undefined;

    return {
        id: user.userId,
        name: user.userName,
        email: user.email,
        phone: details.phone?.trim() ? details.phone : "N/A",
        position: hasNumericRoleId
            ? String(Number(roleIdRaw))
            : roleNameRaw || "N/A",
        roleName: roleNameRaw || undefined,
        department: details.department?.trim() ?? "",
        departmentId: details.departmentId,
        team: details.team,
        status: user.isActive ? details.status ?? "active" : "inactive",
        accountActive: user.isActive,
        hireDate: hireDateForForm(details.hireDate),
        address: details.address ?? user.skills ?? "",
        manager: details.manager ?? "",
        managerId: details.managerId,
        remuneration,
        otherOverheads,
        hourlyRate: user.hourlyRate,
        activeTasks: user.activeTasks,
        hoursThisWeek: user.hoursThisWeek,
        deviceName: user.DeviceName,
        portalUserEmail: details.portalUserEmail,
    };
};

export const getUserReportUrl = (userId: number) =>
    `${REPORT_BASE_URL}/reports/users/${userId}`;

export const buildErrorMessage = (error: unknown) => {
    if (error instanceof Error) {
        return error.message;
    }
    if (typeof error === "string") {
        return error;
    }
    return "Failed to load employees. Please try again.";
};

export const getStatusConfig = (status: string) => {
    switch (status) {
        case "active":
            return {
                bg: "bg-emerald-100 text-emerald-700 hover:bg-emerald-100/80 dark:bg-emerald-950/40 dark:text-emerald-300",
                dot: "bg-emerald-500",
                label: "Active"
            };
        case "inactive":
            return {
                bg: "bg-muted text-muted-foreground hover:bg-muted/80",
                dot: "bg-muted-foreground/50",
                label: "Inactive"
            };
        case "on-leave":
            return {
                bg: "bg-amber-100 text-amber-700 hover:bg-amber-100/80 dark:bg-amber-950/40 dark:text-amber-300",
                dot: "bg-amber-500",
                label: "On Leave"
            };
        default:
            return {
                bg: "bg-muted text-muted-foreground hover:bg-muted/80",
                dot: "bg-muted-foreground/50",
                label: status
            };
    }
};

export const formatDate = (date: Date | null): string => {
    if (!date) return '-';
    return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    }).format(date);
};

export interface EmployeeStats {
    total: number;
    active: number;
    inactive: number;
    onLeave: number;
    topDepartments: { department: string; count: number }[];
    topTeams: { team: string; count: number }[];
}

export function calculateEmployeeStats(employees: Employee[]): EmployeeStats {
    const departmentCounts: Record<string, number> = {};
    const teamCounts: Record<string, number> = {};

    employees.forEach((emp) => {
        const department = emp.department || "Unassigned";
        departmentCounts[department] = (departmentCounts[department] || 0) + 1;
        const team = emp.team || "Unassigned";
        teamCounts[team] = (teamCounts[team] || 0) + 1;
    });

    const topDepartments = Object.entries(departmentCounts)
        .map(([department, count]) => ({ department, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

    const topTeams = Object.entries(teamCounts)
        .filter(([team]) => team !== "Unassigned")
        .map(([team, count]) => ({ team, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

    return {
        total: employees.length,
        active: employees.filter((e) => e.status === 'active').length,
        inactive: employees.filter((e) => e.status === 'inactive').length,
        onLeave: employees.filter((e) => e.status === 'on-leave').length,
        topDepartments,
        topTeams,
    };
}

export type EmployeeFilterStatus = 'all' | 'active' | 'inactive' | 'on-leave' | string;

/** Prefer storing role id string in `Employee.position`; resolve label via roles list when needed. */
export function normalizePositionToRoleId(
    position: string | undefined,
    roles: RoleDto[]
): string {
    if (!position?.trim()) return "";
    const trimmed = position.trim();
    const asNum = Number(trimmed);
    if (Number.isFinite(asNum) && roles.some((r) => r.roleId === asNum)) {
        return String(asNum);
    }
    const byName = roles.find(
        (r) =>
            r.roleName.trim().toLowerCase() === trimmed.toLowerCase()
    );
    return byName ? String(byName.roleId) : trimmed;
}

export function getRoleLabelForPositionField(
    position: string | undefined,
    roles: RoleDto[]
): string {
    if (!position?.trim()) return "â€”";
    const trimmed = position.trim();
    const asNum = Number(trimmed);
    if (Number.isFinite(asNum)) {
        const r = roles.find((x) => x.roleId === asNum);
        if (r) return r.roleName;
    }
    return trimmed;
}

export function filterEmployees(
    employees: Employee[],
    searchTerm: string,
    filterStatus: EmployeeFilterStatus,
    departmentFilter?: string,
    teamFilter?: string,
    rolesForSearch?: RoleDto[]
): Employee[] {
    let filtered = [...employees];

    // Filter by search term
    if (searchTerm) {
        const searchLower = searchTerm.toLowerCase();
        filtered = filtered.filter((employee) => {
            const posHaystack =
                rolesForSearch?.length ?
                    `${employee.position} ${employee.roleName ?? ""} ${getRoleLabelForPositionField(employee.position, rolesForSearch)}`
                :   `${employee.position} ${employee.roleName ?? ""}`;
            return (
                employee.name.toLowerCase().includes(searchLower) ||
                employee.email.toLowerCase().includes(searchLower) ||
                employee.department.toLowerCase().includes(searchLower) ||
                posHaystack.toLowerCase().includes(searchLower) ||
                (employee.team &&
                    employee.team.toLowerCase().includes(searchLower))
            );
        });
    }

    // Filter by status
    if (filterStatus !== 'all') {
        filtered = filtered.filter((employee) => employee.status === filterStatus);
    }

    // Filter by department
    if (departmentFilter && departmentFilter !== 'all') {
        filtered = filtered.filter((employee) => employee.department === departmentFilter);
    }

    // Filter by team
    if (teamFilter && teamFilter !== 'all') {
        filtered = filtered.filter((employee) => (employee.team || "Unassigned") === teamFilter);
    }

    return filtered;
}

export interface TeamWithDetails {
    teamId?: number;
    name: string;
    employees: Employee[];
    activeCount: number;
    departments: string[];
    managerId?: number;
    managerName?: string;
    isActive?: boolean;
}

/** Standard working hours per week (interior fit-out firm). */
export const STANDARD_HOURS_PER_WEEK = 40;
/** Overtime rate multiplier (e.g. 1.5x for time-and-a-half). */
export const OVERTIME_MULTIPLIER = 1.5;

export interface LabourCostSummary {
    totalBaseCost: number;
    totalOvertimeCost: number;
    totalCost: number;
    totalRegularHours: number;
    totalOvertimeHours: number;
    employeeCount: number;
}

export function computeLabourCost(employees: Employee[]): LabourCostSummary {
    let totalBaseCost = 0;
    let totalOvertimeCost = 0;
    let totalRegularHours = 0;
    let totalOvertimeHours = 0;
    const rate = (e: Employee) => e.hourlyRate ?? 0;
    const hours = (e: Employee) => e.hoursThisWeek ?? 0;
    const overtimeHours = (e: Employee) =>
        e.overtimeHoursThisWeek ?? Math.max(0, hours(e) - STANDARD_HOURS_PER_WEEK);

    employees.forEach((e) => {
        const hrs = hours(e);
        const ot = overtimeHours(e);
        const regular = Math.min(hrs, STANDARD_HOURS_PER_WEEK);
        const r = rate(e);
        totalBaseCost += regular * r;
        totalOvertimeCost += ot * r * OVERTIME_MULTIPLIER;
        totalRegularHours += regular;
        totalOvertimeHours += ot;
    });

    return {
        totalBaseCost,
        totalOvertimeCost,
        totalCost: totalBaseCost + totalOvertimeCost,
        totalRegularHours,
        totalOvertimeHours,
        employeeCount: employees.length,
    };
}

export function getTeamsWithDetails(employees: Employee[]): TeamWithDetails[] {
    const byTeam: Record<string, Employee[]> = {};
    employees.forEach((emp) => {
        const team = emp.team?.trim() || "Unassigned";
        if (!byTeam[team]) byTeam[team] = [];
        byTeam[team].push(emp);
    });
    return Object.entries(byTeam)
        .filter(([name]) => name !== "Unassigned")
        .map(([name, emps]) => ({
            name,
            employees: emps,
            activeCount: emps.filter((e) => e.status === "active").length,
            departments: [...new Set(emps.map((e) => e.department).filter(Boolean))],
        }))
        .sort((a, b) => b.employees.length - a.employees.length);
}

/**
 * Shared: build the `userDetails` OBJECT stored on the user for create/update.
 * IMPORTANT: return a plain object, NOT a stringified JSON. The backend binds
 * this with System.Text.Json and SP_Masters reads it via JSON_QUERY('$.UserDetails');
 * a string makes JSON_QUERY return NULL and the SP silently keeps the old details.
 */
function buildUserDetailsObject(
    employee: Omit<Employee, "id">,
    portalUserEmail: string
): Record<string, unknown> {
    return {
        portalUserEmail,
        phone: employee.phone,
        department: employee.department,
        departmentId: employee.departmentId,
        team: employee.team,
        status: employee.status,
        hireDate: employee.hireDate,
        address: employee.address,
        manager: employee.manager,
        managerId: employee.managerId,
        remuneration: employee.remuneration,
        otherOverheads: employee.otherOverheads,
    };
}

export function buildCreateUserPayload(
    employee: Omit<Employee, "id">,
    portalUserEmail: string,
    portalPassword: string
): CreateUserRequest {
    const { name, email, position, hourlyRate, remuneration, otherOverheads } =
        employee;

    const rate = hourlyRate ?? (remuneration ?? 0) + (otherOverheads ?? 0);

    /** `position` carries role id; send as number in create-user payload. */
    const roleFromPosition = Number(position);

    return {
        name,
        email,
        roleId: roleFromPosition,
        hourlyRate: rate,
        portalUserEmail,
        portalPassword,
        userDetails: buildUserDetailsObject(employee, portalUserEmail),
    };
}

export function buildUpdateUserPayload(
    employee: Omit<Employee, "id">,
    portalUserEmail: string,
    portalPassword: string
): UpdateUserRequest {
    const { name, email, position, hourlyRate, remuneration, otherOverheads } =
        employee;

    const rate = hourlyRate ?? (remuneration ?? 0) + (otherOverheads ?? 0);
    const roleFromPosition = Number(position);

    return {
        name,
        email,
        roleId: roleFromPosition,
        hourlyRate: rate,
        portalUserEmail: portalUserEmail || undefined,
        // Blank password = keep current: omit so the backend doesn't overwrite it.
        portalPassword: portalPassword.trim() ? portalPassword : undefined,
        userDetails: buildUserDetailsObject(employee, portalUserEmail),
    };
}

/** Spread into CreateEmployeeDialog `initialData` (edit mode). */
export function employeeToFormInitialData(
    employee: Employee
): Partial<Omit<Employee, "id">> {
    const { id: _id, ...rest } = employee;
    return rest;
}