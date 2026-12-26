import { useSearchParams, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { VALID_DASH_KEYS, type DashKey } from "./dashboardTabs";
import { useDashboardAccess } from "./useDashboardAccess";
import { isAdminRole } from "@/store/auth-permissions";
import CompanyOverviewDashboard from "./components/CompanyOverviewDashboard";
import TeamManagerDashboardView from "./components/TeamManagerDashboardView";
import ProjectManagerDashboardView from "./components/ProjectManagerDashboardView";
import FinanceDashboardView from "./components/FinanceDashboardView";
import ManagementDashboardView from "./components/ManagementDashboardView";
import AdminSystemDashboardView from "./components/AdminSystemDashboardView";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser } from "@/store/authSlice";

// key → dashboard body. `employee` redirects to /app/dashboard (Overview).
const DASH_COMPONENTS: Record<DashKey, React.ComponentType> = {
  company:    CompanyOverviewDashboard,
  employee:   () => null,
  team:       TeamManagerDashboardView,
  project:    ProjectManagerDashboardView,
  finance:    FinanceDashboardView,
  management: ManagementDashboardView,
  admin:      AdminSystemDashboardView,
};

export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const authUser = useAppSelector(selectAuthUser);
  const isAdmin = isAdminRole(authUser?.role);
  const { visibleKeys, canViewOthers, hasRoleContext } = useDashboardAccess();

  // Ordinary employees don't belong on the admin dashboard module at all — send
  // them to their Overview dashboard. Wait for the role context to load so
  // a manager/admin isn't bounced during the auth-loading window.
  // Managers (isManager) are allowed through even before role context arrives.
  useEffect(() => {
    const isManager = authUser?.isManager === true;
    if ((hasRoleContext || isManager) && !canViewOthers) {
      navigate("/app/dashboard", { replace: true });
    }
  }, [hasRoleContext, canViewOthers, navigate, authUser?.isManager]);

  const viewParam = searchParams.get("view") as DashKey | null;
  // Legacy ?view=employee → personal Overview. Admins never use that view.
  useEffect(() => {
    if (viewParam === "employee" && !isAdmin) {
      navigate("/app/dashboard", { replace: true });
    }
  }, [viewParam, navigate, isAdmin]);

  const requestedKey: DashKey =
    viewParam && VALID_DASH_KEYS.includes(viewParam) && viewParam !== "employee"
      ? viewParam
      : visibleKeys[0] ?? "team";
  // Block direct `?view=admin` (etc.) for roles without that tab — fall back to
  // the first privileged tab they can see.
  const activeKey: DashKey = visibleKeys.includes(requestedKey)
    ? requestedKey
    : visibleKeys[0] ?? "team";

  const ActiveComponent = DASH_COMPONENTS[activeKey];

  // Keep ?view= in the URL so the sidebar highlights the dashboard actually shown.
  useEffect(() => {
    if (viewParam === "employee" && !isAdmin) return;
    if (visibleKeys.length === 0) return;
    const valid =
      viewParam != null &&
      viewParam !== "employee" &&
      VALID_DASH_KEYS.includes(viewParam) &&
      visibleKeys.includes(viewParam);
    if (!valid) {
      setSearchParams({ view: activeKey }, { replace: true });
    }
  }, [viewParam, visibleKeys, activeKey, isAdmin, setSearchParams]);

  if ((viewParam === "employee" && !isAdmin) || visibleKeys.length === 0) {
    return null;
  }

  // Redesigned view: brings its own page frame.
  if (activeKey === "company") return <CompanyOverviewDashboard />;

  return (
    <div className="px-4 pb-8 pt-5 md:px-6">
      <ActiveComponent />
    </div>
  );
}
