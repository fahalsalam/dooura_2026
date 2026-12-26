export interface Employee {
    id: number;
    name: string;
    email: string;
    phone: string;
    position: string;
    department: string;
    departmentId?: number;
    team?: string;
    status: "active" | "inactive" | "on-leave";
    /** false once deactivated: the person cannot sign in and the record cannot be edited. */
    accountActive?: boolean;
    hireDate: string;
    avatar?: string;
    address?: string;
    /** Reporting manager's display name (kept for back-compat + labels). */
    manager?: string;
    /** Reporting manager's employee id — the reliable reporting-line link. */
    managerId?: number;
    /** Base pay / salary component (e.g. per hour). */
    remuneration?: number;
    /** Additional cost component (e.g. per hour). Total rate = remuneration + otherOverheads. */
    otherOverheads?: number;
    /** Derived or legacy total rate per hour. If remuneration/otherOverheads set, use their sum for display. */
    hourlyRate?: number;
    activeTasks?: number;
    hoursThisWeek?: number;
    /** Overtime hours this week (beyond standard week). If omitted, derived as max(0, hoursThisWeek - 40). */
    overtimeHoursThisWeek?: number;
    deviceName?: string;
    /** From GET users list (`roleName`); preferred label for Position when set */
    roleName?: string;
    /** Parsed from `userDetailsJson` (portal login); used for edit form and local state. */
    portalUserEmail?: string;
}

export interface ApiUser {
    userId: number;
    userName: string;
    email: string;
    /** Legacy / alternate field */
    role?: string;
    roleId?: number;
    roleName?: string;
    RoleName?: string;
    hourlyRate: number;
    skills?: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    activeTasks: number;
    hoursThisWeek: number;
    DeviceName: string;
    userDetailsJson?: string | null;
}

export interface ApiUsersResponse {
    success: boolean;
    message: string;
    data: ApiUser[];
}

export interface EmployeesPageProps {
    onViewReport?: (userId: number, userName: string, deviceName?: string) => void;
    onEmployeeClick?: (employee: Employee) => void;
}
