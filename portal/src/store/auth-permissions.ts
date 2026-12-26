import type { User } from "@/services/api";
import { REPORTS, reportPermId } from "@/constants/reportsCatalog";

export type PermissionAction = "create" | "view" | "edit" | "delete";

type RoleContext = User["roleContext"] | null | undefined;

const MODULE_ALIAS: Record<string, string> = {
  task: "taskmanagement",
  tasks: "taskmanagement",
  project: "projectmanagement",
  projects: "projectmanagement",
  employee: "employees",
  employees: "employees",
  productivities: "productivity",
  role: "roles",
  monitoring: "settings",
};

export function normalizeModule(moduleName: string): string {
  const key = moduleName.trim().toLowerCase();
  return MODULE_ALIAS[key] ?? key;
}

export function isAdminRole(role?: string | null): boolean {
  const roleName = role?.trim().toLowerCase();
  return roleName === "admin" || roleName === "administrator";
}

/** Login/`/auth/me` flag — grants Team Manager dashboard regardless of role matrix. */
export function isTeamManagerUser(user: User | null | undefined): boolean {
  return user?.isManager === true;
}

/**
 * Modules that must NEVER show for a non-admin who has no explicit permission
 * grant. Everything else (dashboard, tasks, projects…) stays visible by default.
 * Keeps employees out of admin dashboards, reports, employee management & settings.
 */
const ADMIN_ONLY_MODULES = new Set<string>([
  "admindashboard",
  "dash-company",
  "dash-employee",
  "dash-team",
  "dash-project",
  "dash-finance",
  "dash-management",
  "dash-admin",
  "reports",
  "employees",
  "settings",
  "roles",
  "departments",
  "settingsforms",
  // Project management is admin-only (its page shows "Access Denied" to non-admins),
  // so keep the menu in sync and hidden for ordinary employees.
  "projectmanagement",
  "projects",
]);

export function isAdminOnlyModule(moduleName: string): boolean {
  const key = moduleName.trim().toLowerCase();
  // Every individual report (report:<id>) is admin-only, like the Reports module.
  if (key.startsWith("report:")) return true;
  return ADMIN_ONLY_MODULES.has(key);
}

/**
 * Can this user see AT LEAST ONE report? True for admins, for the legacy module
 * grant "reports" (= all reports, backward-compat), or for any per-report grant.
 * Drives whether the Reports menu item + hub are shown.
 */
export function canViewAnyReport(
  user: User | null | undefined,
  roleContextOverride?: RoleContext
): boolean {
  if (isAdminRole(user?.role)) return true;
  if (canAuthViewModule(user, "reports", roleContextOverride)) return true;
  return REPORTS.some((r) =>
    canAuthViewModule(user, reportPermId(r.id), roleContextOverride)
  );
}

/**
 * Can this user open THIS specific report? Admin / legacy "reports" grant / the
 * per-report grant all qualify.
 */
export function canViewReport(
  user: User | null | undefined,
  reportId: string,
  roleContextOverride?: RoleContext
): boolean {
  if (isAdminRole(user?.role)) return true;
  if (REPORTS.some((r) => r.id === reportId && r.adminOnly)) return false;
  if (canAuthViewModule(user, "reports", roleContextOverride)) return true;
  return canAuthViewModule(user, reportPermId(reportId), roleContextOverride);
}

function parseRoleDetails(detailsJson?: string | null): Record<string, unknown> | null {
  if (!detailsJson || !detailsJson.trim()) return null;
  try {
    return JSON.parse(detailsJson) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function resolveRoleDetails(roleContext?: RoleContext): Record<string, unknown> | null {
  if (!roleContext) return null;
  if (roleContext.details && typeof roleContext.details === "object") {
    return roleContext.details;
  }
  return parseRoleDetails(roleContext.detailsJson);
}

export function hasAuthPermission(
  user: User | null | undefined,
  moduleName: string,
  action: PermissionAction,
  roleContextOverride?: RoleContext
): boolean {
  if (isAdminRole(user?.role)) return true;

  const normalizedModule = normalizeModule(moduleName);
  // Team managers (isManager from login) always get the Team Manager dashboard view.
  if (
    action === "view" &&
    (normalizedModule === "dash-team" || normalizedModule === "admindashboard") &&
    isTeamManagerUser(user)
  ) {
    return true;
  }

  const details = resolveRoleDetails(roleContextOverride ?? user?.roleContext);
  if (!details) return false;

  const permission = details.permission as
    | Record<string, Partial<Record<PermissionAction, boolean>>>
    | undefined;
  const routeActions = permission?.[normalizedModule];
  return Boolean(routeActions?.[action]);
}

export function canAuthViewModule(
  user: User | null | undefined,
  moduleName: string,
  roleContextOverride?: RoleContext
): boolean {
  return hasAuthPermission(user, moduleName, "view", roleContextOverride);
}

export function canAccessRoute(
  user: User | null | undefined,
  href: string,
  roleContextOverride?: RoleContext
): boolean {
  if (isAdminRole(user?.role)) return true;
  const roleContext = roleContextOverride ?? user?.roleContext;

  // Managers always reach the Team Manager dashboard (and its parent admin shell).
  if (
    isTeamManagerUser(user) &&
    (href === "dash-team" || href === "admindashboard")
  ) {
    return true;
  }

  // No role context loaded: allow ordinary employee routes (dashboard/tasks/projects)
  // but NEVER admin-only ones (admin dashboards, reports, employees, settings…).
  if (!roleContext) return !isAdminOnlyModule(href);
  if (href === "dashboard") return true;
  // A user's own running timers - not a module, nothing to restrict.
  if (href === "runningtasks") return true;
  if (href === "board") {
    return (
      canAuthViewModule(user, "taskmanagement", roleContext) ||
      canAuthViewModule(user, "projectmanagement", roleContext)
    );
  }
  if (href === "reports") return canViewAnyReport(user, roleContext);
  if (href === "tasks") return canAuthViewModule(user, "taskmanagement", roleContext);
  if (href === "settingsforms") {
    return (
      canAuthViewModule(user, "settingsforms", roleContext) ||
      canAuthViewModule(user, "roles", roleContext) ||
      canAuthViewModule(user, "settings", roleContext) ||
      canAuthViewModule(user, "departments", roleContext)
    );
  }
  return canAuthViewModule(user, href, roleContext);
}
