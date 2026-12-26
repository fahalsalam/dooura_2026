// Centralized API Configuration

/** Builds a /reports/<slug> URL with optional date range + project filter. */
const reportUrl = (
  slug: string,
  fromDate?: string,
  toDate?: string,
  projectId?: number | null
): string => {
  const params = new URLSearchParams();
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  if (projectId != null) params.set("projectId", String(projectId));
  const qs = params.toString();
  return qs ? `/reports/${slug}?${qs}` : `/reports/${slug}`;
};

/** Always used for `npm run build` / production bundles. */
const PROD_API_BASE = "https://api.dooura.net/api/v1";

/** Dev fallback when Vite has not injected VITE_API_BASE_URL. */
const DEV_API_FALLBACK = "http://winserv19.scanntek1.com:545/api/v1";

export const API_CONFIG = {
  // `npm run build` → always https://api.dooura.net/api/v1
  // `npm run dev` → VITE_API_BASE_URL (winserv19 / local from vite.config)
  BASE_URL: import.meta.env.PROD
    ? PROD_API_BASE
    : (import.meta.env.VITE_API_BASE_URL ?? DEV_API_FALLBACK),

  // Authentication endpoints
  AUTH: {
    LOGIN: "/auth/login",
    CHANGE_PASSWORD: "/auth/change-password",
    ROLES: "/auth/roles",
    ROLE_BY_ID: (roleId: string | number) => `/auth/roles/${roleId}`,
    // Legacy OAuth code exchange (UI no longer starts SSO).
    SSO_EXCHANGE: "/auth/sso-exchange",
  },

  // Optional OIDC settings (unused by default login UI).
  // VITE_SSO_AUTHORITY may still be set for legacy callbacks.
  SSO: {
    AUTHORITY: import.meta.env.VITE_SSO_AUTHORITY ?? "http://localhost:5100",
    CLIENT_ID: "dooura-app",
    SCOPE: "openid profile email",
  },

  // Time desk endpoints
  TIMEDESK: {
    START: "/timedesk/start",
    END: "/timedesk/end",
    CURRENT: "/timedesk/current",
    ENTRY: {
      START: "/timedesk/entry/start",
      END: "/timedesk/entry/end",
      SESSION: (sessionId: number) => `/timedesk/entry/session/${sessionId}`,
      ACTIVE: (sessionId: number) =>
        `/timedesk/entry/session/${sessionId}/active`,
    },
  },

  // Task management endpoints
  TASK_MANAGEMENT: {
    TASKS: "/taskmanagement/tasks",
    TASK: (taskId?: string | number) =>
      taskId ? `/taskmanagement/task/${taskId}` : "/taskmanagement/task",
  },

  // New task endpoints (project-based)
  PROJECT_TASKS: {
    CREATE: "/postTask",
    PUT_TASK: "/putTask",
    ASSIGNED_TASKS_BY_USER: (userId: string | number) =>
      `/getAssignedTasks?userId=${userId}`,
    BY_PROJECT: (projectId: string | number, tag?: string | null) => {
      const params = new URLSearchParams({
        projectId: String(projectId),
      });
      const normalizedTag = typeof tag === "string" ? tag.trim() : "";
      if (normalizedTag) {
        params.set("tag", normalizedTag);
      }
      return `/getTasksByProject?${params.toString()}`;
    },
    IN_PROGRESS_BY_PROJECT: (projectId: string | number) =>
      `/getInProgressTasksByProject?projectId=${projectId}`,
    /** Running timers for the signed-in user (optional project filter). */
    RUNNING_TASK: (projectId?: number | null) => {
      if (projectId != null && Number.isFinite(projectId) && projectId > 0) {
        return `/getRunningTask?projectId=${projectId}`;
      }
      return `/getRunningTask`;
    },
    RUNNING_TASK_COUNT: (projectId?: number | null) => {
      if (projectId != null && Number.isFinite(projectId) && projectId > 0) {
        return `/getRunningTaskCount?projectId=${projectId}`;
      }
      return `/getRunningTaskCount`;
    },
    KANBAN_COLUMNS: (projectId: string | number) =>
      `/getProjectKanbanColumns?projectId=${projectId}`,
    POST_KANBAN_COLUMN: "/postProjectKanbanColumn",
    PUT_KANBAN_COLUMNS_ORDER: "/putProjectKanbanColumnsOrder",
    DELETE_KANBAN_COLUMN: (projectId: string | number, columnId: string) =>
      `/projectKanbanColumn?projectId=${projectId}&columnId=${encodeURIComponent(columnId)}`,
    PATCH_STATUS: "/patchTaskStatus",
    DELETE_TASK: "/deleteTask",
    PATCH_SUBTASK: "/patchSubtask",
    DETAILS: (taskId: string | number) => `/getTask/${taskId}`,
    COMMENTS: (taskId: string | number, projectId: string | number) =>
      `/getTaskComments/${taskId}?projectId=${projectId}`,
    POST_COMMENT: "/postTaskComment",
    POST_TIMER_ACTION: "/postTaskTimerAction",
    TIMER_LOG: (taskId: string | number, projectId: string | number) =>
      `/getTaskTimerLog?taskId=${taskId}&projectId=${projectId}`,
    MEETINGS: (projectId: string | number) =>
      `/getTaskMeetings?projectId=${projectId}`,
    POST_MEETING: "/postTaskMeeting",
  },

  // User management endpoints
  USERS: {
    LIST: "/getAllusers",
    CREATE: "/postuser",
    // Update takes userId via header (matches backend [FromHeader]int userId).
    UPDATE: "/putUser",
    /** DELETE with headers: userId, isActive. Company admins only. */
    SET_ACTIVE: "/userDeactivate",
  },

  // Teams endpoints
  TEAMS: {
    LIST: "/getAllTeams",
    CREATE: "/postTeam",
    UPDATE: "/putTeam",
    /** Headers: teamId, isActive (default false) */
    DEACTIVATE: "/teamDeactivate",
  },

  // Admin departments (Settings)
  ADMIN_DEPARTMENTS: {
    LIST: "/getAdminDepartments",
    CREATE: "/postAdminDepartment",
    UPDATE: (departmentId: number) => `/putAdminDepartment/${departmentId}`,
    DELETE: (departmentId: number) => `/deleteAdminDepartment/${departmentId}`,
  },

  // Project category master (Settings + project form dropdown)
  PROJECT_CATEGORIES: {
    LIST: "/getProjectCategories",
    CREATE: "/postProjectCategory",
    UPDATE: (categoryId: number) => `/putProjectCategory/${categoryId}`,
    DELETE: (categoryId: number) => `/deleteProjectCategory/${categoryId}`,
  },

  // Site master (Settings > Sites) + project<->site links. SP_Site backs all of these.
  SITES: {
    LIST: "/getSites",
    CREATE: "/postSite",
    UPDATE: (siteId: number) => `/putSite/${siteId}`,
    DELETE: (siteId: number) => `/deleteSite/${siteId}`,
    /** Sites currently linked to one project. */
    BY_PROJECT: (projectId: number) => `/getProjectSites?projectId=${projectId}`,
    /** REPLACES a project's whole site list — send the complete set. */
    SET_FOR_PROJECT: "/putProjectSites",
    /** Employees mapped to one site. */
    EMPLOYEES: (siteId: number) => `/getSiteEmployees?siteId=${siteId}`,
    /** Bulk-REPLACES a site's whole crew. */
    SET_EMPLOYEES: "/putSiteEmployees",
  },

  // Project management endpoints
  PROJECTS: {
    LIST: "/getAllProjects",
    CREATE: "/postProject",
    // Update takes projectId via header (Swagger [FromHeader] int projectId).
    UPDATE: "/putProject",
    DELETE: (projectId: string | number) =>
      `/deleteProject?projectId=${encodeURIComponent(String(projectId))}`,
    PIN: "/putProjectPin",
    BY_PROJECT_ID: (projectId: string | number) =>
      `/getProjectDetailsByProjectId?projectId=${projectId}`,
    DETAILS_JSON: (projectId: string | number) =>
      `/getProjectDetailsJson?projectId=${projectId}`,
    ASSIGNED_USERS: (projectId: string | number) =>
      `/getProjectAssignedUsers?projectId=${projectId}`,
    LOGS: (projectId: string | number) =>
      `/getProjectLogs?projectId=${projectId}`,
    TIME_SUMMARY: (projectId: string | number) =>
      `/getProjectTimeSummary?projectId=${projectId}`,
    TASK_TAGS: (projectId: string | number) =>
      `/projects/${projectId}/tasks/tags`,
    NOTES: (projectId: string | number) =>
      `/getProjectNotes?projectId=${projectId}`,
    ADD_NOTE: (projectId: string | number) =>
      `/addProjectNote?projectId=${projectId}`,
    UPDATE_NOTE: (projectId: string | number) =>
      `/updateProjectNote?projectId=${projectId}`,
    DELETE_NOTE: (projectId: string | number, noteId: string) =>
      `/deleteProjectNote?projectId=${projectId}&noteId=${encodeURIComponent(noteId)}`,
    /** Project form layout templates (JSON payload + active flag) */
    TEMPLATES_LIST: "/getProjectTemplates",
    /** Active project form template(s) for new project UI */
    TEMPLATES_ACTIVE_LIST: "/getActiveProjectTemplates",
    TEMPLATES_POST: "/postProjectTemplate",
    TEMPLATES_PUT: (projectTemplateId: string | number) =>
      `/putProjectTemplate?projectTemplateId=${encodeURIComponent(String(projectTemplateId))}`,
    TEMPLATES_DELETE: (projectTemplateId: string | number) =>
      `/deleteProjectTemplate?projectTemplateId=${encodeURIComponent(String(projectTemplateId))}`,
  },

  // Branding endpoints (per-tenant company name / logo / accent / theme)
  BRANDING: {
    BASE: "/branding",
  },

  // Onboarding (company profile + branding + complete) — used by Settings
  ONBOARDING: {
    BASE: "/onboarding",
    COMPANY_PROFILE: "/onboarding/company-profile",
    BRANDING: "/onboarding/branding",
    BRANDING_SKIP: "/onboarding/branding/skip",
    COMPLETE: "/onboarding/complete",
  },

  // Reports hub endpoints (SP_Report*)
  REPORTS: {
    TIME_LOGGED: (fromDate: string, toDate: string, userId?: number | null, projectId?: number | null) => {
      const params = new URLSearchParams({ fromDate, toDate });
      if (userId != null) params.set("userId", String(userId));
      if (projectId != null) params.set("projectId", String(projectId));
      return `/reports/time-logged?${params.toString()}`;
    },
    ATTENDANCE: (fromDate: string, toDate: string, userId?: number | null) => {
      const params = new URLSearchParams({ fromDate, toDate });
      if (userId != null) params.set("userId", String(userId));
      return `/reports/attendance?${params.toString()}`;
    },
    LABOR_COST: (fromDate: string, toDate: string, userId?: number | null, projectId?: number | null) => {
      const params = new URLSearchParams({ fromDate, toDate });
      if (userId != null) params.set("userId", String(userId));
      if (projectId != null) params.set("projectId", String(projectId));
      return `/reports/labor-cost?${params.toString()}`;
    },
    PROJECT_STATUS: (projectId?: number | null) => reportUrl("project-status", undefined, undefined, projectId),
    LOGGED_VS_ESTIMATED: (fromDate: string, toDate: string, projectId?: number | null) =>
      reportUrl("logged-vs-estimated", fromDate, toDate, projectId),
    OVERDUE_TASKS: (projectId?: number | null) => reportUrl("overdue-tasks", undefined, undefined, projectId),
    THROUGHPUT: (fromDate: string, toDate: string, projectId?: number | null) =>
      reportUrl("throughput", fromDate, toDate, projectId),
    MEETINGS: (fromDate: string, toDate: string, projectId?: number | null) =>
      reportUrl("meetings", fromDate, toDate, projectId),
    WORKLOAD: (fromDate: string, toDate: string, projectId?: number | null) =>
      reportUrl("workload", fromDate, toDate, projectId),
    ACTIVITY_RANKING: (fromDate: string, toDate: string, projectId?: number | null) =>
      reportUrl("activity-ranking", fromDate, toDate, projectId),
    BILLABLE_HOURS: (fromDate: string, toDate: string, projectId?: number | null) =>
      reportUrl("billable-hours", fromDate, toDate, projectId),
    UNASSIGNED_TASKS: (projectId?: number | null) => reportUrl("unassigned-tasks", undefined, undefined, projectId),
    BUDGET_VS_ACTUAL: (projectId?: number | null) => reportUrl("budget-vs-actual", undefined, undefined, projectId),
    ACTIVITY_LOG: (fromDate: string, toDate: string, projectId?: number | null) =>
      reportUrl("activity-log", fromDate, toDate, projectId),
    PRESENCE: () => `/reports/presence`,
    TIMESHEET: (fromDate: string, toDate: string, projectId?: number | null) =>
      reportUrl("timesheet", fromDate, toDate, projectId),
    DEADLINE_ADHERENCE: (fromDate: string, toDate: string, projectId?: number | null) =>
      reportUrl("deadline-adherence", fromDate, toDate, projectId),
    CHANGE_HISTORY: (fromDate: string, toDate: string, projectId?: number | null) =>
      reportUrl("change-history", fromDate, toDate, projectId),
    SCORECARD: (fromDate: string, toDate: string, projectId?: number | null) =>
      reportUrl("scorecard", fromDate, toDate, projectId),
    WORK_BREAK: (fromDate: string, toDate: string) =>
      `/reports/work-break?fromDate=${fromDate}&toDate=${toDate}`,
    PROJECT_PROGRESS: (projectId?: number | null) => reportUrl("project-progress", undefined, undefined, projectId),
    UTILIZATION: (fromDate: string, toDate: string) =>
      `/reports/utilization?fromDate=${fromDate}&toDate=${toDate}`,
    IDLE_BREAK: (fromDate: string, toDate: string) =>
      `/reports/idle-break?fromDate=${fromDate}&toDate=${toDate}`,
    TEAM_PERFORMANCE: (fromDate: string, toDate: string) =>
      `/reports/team-performance?fromDate=${fromDate}&toDate=${toDate}`,
    BUDGET_BURN: (projectId?: number | null) => reportUrl("budget-burn", undefined, undefined, projectId),
    LATE_SHORT: (fromDate: string, toDate: string, shiftStart?: string, standardHours?: number) => {
      const params = new URLSearchParams({ fromDate, toDate });
      if (shiftStart) params.set("shiftStart", shiftStart);
      if (standardHours != null) params.set("standardHours", String(standardHours));
      // The shift start is a local time; check-ins are stored in UTC.
      params.set("utcOffsetMinutes", String(-new Date().getTimezoneOffset()));
      return `/reports/late-short?${params.toString()}`;
    },
    // Drill-down detail drawers
    MEMBER_DETAIL: (userId: number, fromDate: string, toDate: string) =>
      `/reports/member-detail?userId=${userId}&fromDate=${fromDate}&toDate=${toDate}`,
    PROJECT_DETAIL: (projectId: number) => `/reports/project-detail?projectId=${projectId}`,
    TASK_DETAIL: (taskId: number) => `/reports/task-detail?taskId=${taskId}`,
    SESSION_DETAIL: (sessionId: number) => `/reports/session-detail?sessionId=${sessionId}`,
  },

  // Employee dashboard (per-user) endpoints
  DASHBOARD: {
    ACTIVITY: (top = 15) => `/dashboard/activity?top=${top}`,
    WEEKLY_PERFORMANCE: (fromDate: string, toDate: string) =>
      `/dashboard/weekly-performance?fromDate=${fromDate}&toDate=${toDate}`,
  },

  // Screenshot endpoints
  SCREENSHOTS: {
    USER: (userId: number, pageNumber: number, pageSize: number) =>
      `/screenshots/user/${userId}?pageNumber=${pageNumber}&pageSize=${pageSize}`,
    UPLOAD: "/screenshots/upload",
  },

  // Analytics endpoints
  ANALYTICS: {
    REALTIME_ACTIVITY: (systemId: string, minutesBack: number) =>
      `/analytics/device/realtime-activity?systemID=${systemId}&minutesBack=${minutesBack}`,
  },

  // Default headers
  DEFAULT_HEADERS: {
    "Content-Type": "application/json",
    accept: "*/*",
  },
} as const;

// Environment-based configuration
export const getApiBaseUrl = (): string => {
  // In development, you might want to use a different URL
  if (process.env.NODE_ENV === "development") {
    return API_CONFIG.BASE_URL;
  }
  return API_CONFIG.BASE_URL;
};

// Helper function to build full URLs
export const buildApiUrl = (endpoint: string): string => {
  return `${getApiBaseUrl()}${endpoint}`;
};
