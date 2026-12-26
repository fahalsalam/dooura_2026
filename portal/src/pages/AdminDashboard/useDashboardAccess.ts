import { useMemo } from "react";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser } from "@/store/authSlice";
import { canAuthViewModule, isAdminOnlyModule, isAdminRole } from "@/store/auth-permissions";
import { DASHBOARD_TABS, type DashKey } from "./dashboardTabs";

/** Dashboard tab key → the permission module the sidebar gates it with. */
const TAB_MODULE: Record<DashKey, string> = {
  company: "dash-company",
  employee: "dash-employee",
  team: "dash-team",
  project: "dash-project",
  finance: "dash-finance",
  management: "dash-management",
  admin: "dash-admin",
};

/**
 * Which dashboard tabs the signed-in user may see — mirrors the exact `canView`
 * rule the sidebar uses (app-sidebar.tsx) so the top-nav tabs, the page body and
 * the employee picker all agree. Without this, an ordinary employee could reach
 * the manager/admin dashboards (and other employees' data) via the tabs or a
 * direct `?view=` URL.
 */
export function useDashboardAccess() {
  const authUser = useAppSelector(selectAuthUser);
  const roleContext = authUser?.roleContext ?? null;
  const isRoleAdmin = isAdminRole(authUser?.role);
  const hasRoleContext = Boolean(roleContext);

  const canView = useMemo(
    () => (module: string) =>
      isRoleAdmin ||
      (authUser?.isManager === true &&
        (module === "dash-team" || module === "admindashboard")) ||
      (hasRoleContext
        ? canAuthViewModule(authUser, module, roleContext)
        : !isAdminOnlyModule(module)),
    [authUser, roleContext, isRoleAdmin, hasRoleContext]
  );

  const visibleKeys = useMemo(() => {
    const keys = DASHBOARD_TABS.map((t) => t.key).filter((k) =>
      canView(TAB_MODULE[k])
    ) as DashKey[];
    // Login isManager flag always unlocks Team Manager even without a role grant.
    if (authUser?.isManager === true && !keys.includes("team")) {
      keys.push("team");
    }
    // Personal "Employee Dashboard" is retired — employees use /app/dashboard
    // (Overview). Keep Team / Project / … for privileged roles only.
    return keys.filter((k) => k !== "employee");
  }, [canView, authUser?.isManager]);

  // Privileged = may view a role dashboard other than the personal Overview.
  // Ordinary employees (no team/project/… tabs) stay on /app/dashboard.
  const canViewOthers = useMemo(
    () =>
      isRoleAdmin ||
      authUser?.isManager === true ||
      visibleKeys.length > 0,
    [isRoleAdmin, authUser?.isManager, visibleKeys]
  );

  return { canView, visibleKeys, canViewOthers, isRoleAdmin, hasRoleContext };
}
