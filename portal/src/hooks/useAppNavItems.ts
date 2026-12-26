import { useMemo } from "react";
import {
  Activity,
  BarChart3,
  ClipboardList,
  CircleUserRound,
  FolderOpenDot,
  LayoutDashboard,
  Settings,
  Timer,
  Kanban,
  Users,
  Wallet,
  TrendingUp,
  BarChart2,
  Shield,
  type LucideIcon, ScanSearch, Gauge, AppWindow, Target, Camera, MonitorSmartphone, Coffee,
} from "lucide-react";
import {
  canAccessRoute,
  canAuthViewModule,
  canViewAnyReport,
  isAdminRole,
  isAdminOnlyModule,
  isTeamManagerUser,
} from "@/store/auth-permissions";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser } from "@/store/authSlice";
import { useRunningTaskCount } from "@/hooks/useRunningTaskCount";

export interface AppNavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Icon colour in the menus (a full Tailwind class string, light and dark). */
  iconClass?: string;
  badge?: number;
  children?: AppNavItem[];
}

export interface AppNavSection {
  label: string;
  items: AppNavItem[];
}

/**
 * Shared navigation model for desktop sidebar + mobile bottom bar.
 */
export function useAppNavItems(userRole = "Employee") {
  const authUser = useAppSelector(selectAuthUser);
  const { data: runningTaskCount = 0 } = useRunningTaskCount();
  const roleContext = authUser?.roleContext ?? null;
  const roleName = authUser?.role ?? userRole;
  const isRoleAdmin = isAdminRole(roleName);
  const hasRoleContext = Boolean(roleContext);
  const isManager = isTeamManagerUser(authUser);

  return useMemo(() => {
    const canView = (module: string) =>
      isRoleAdmin ||
      (isManager &&
        (module === "dash-team" || module === "admindashboard")) ||
      (hasRoleContext
        ? canAuthViewModule(authUser, module, roleContext)
        : !isAdminOnlyModule(module));

    const isAdmin =
      isRoleAdmin || (hasRoleContext ? canView("admindashboard") : false);

    const canSeeTeamDashboard =
      isAdmin || isManager || canView("dash-team");

    // Admins land on the company overview. Everyone else keeps the personal
    // session dashboard, including team managers.
    const dashboardChildren: AppNavItem[] = isRoleAdmin
      ? [{ title: "Overview", href: "dash-company", icon: LayoutDashboard, iconClass: "text-blue-500 dark:text-blue-400" }]
      : [{ title: "Overview", href: "dashboard", icon: LayoutDashboard, iconClass: "text-blue-500 dark:text-blue-400" }];
    if (canSeeTeamDashboard) {
      dashboardChildren.push({
        title: "My team",
        href: "dash-team",
        icon: Users,
        iconClass: "text-teal-500 dark:text-teal-400",
      });
    }
    // The API checks these same permissions, so a link never leads to a refused page.
    const roleDashboards: AppNavItem[] = [
      { title: "Management", href: "dash-management", icon: TrendingUp, iconClass: "text-fuchsia-500 dark:text-fuchsia-400" },
      { title: "Finance", href: "dash-finance", icon: Wallet, iconClass: "text-lime-600 dark:text-lime-400" },
      { title: "Project manager", href: "dash-project", icon: BarChart2, iconClass: "text-purple-500 dark:text-purple-400" },
    ];
    dashboardChildren.push(...roleDashboards.filter((item) => canView(item.href)));
    if (isAdmin || canView("dash-admin")) {
      dashboardChildren.push({
        title: "System",
        href: "dash-admin",
        icon: Shield,
        iconClass: "text-red-500 dark:text-red-400",
      });
    }

    const dashboardItem: AppNavItem = {
      title: "Dashboard",
      href: isRoleAdmin ? "admindashboard" : "dashboard",
      icon: LayoutDashboard,
      iconClass: "text-indigo-500 dark:text-indigo-400",
      children: dashboardChildren,
    };

    const runningTasksItem: AppNavItem = {
      title: "Running tasks",
      href: "runningtasks",
      icon: Timer,
      iconClass: "text-amber-500 dark:text-amber-400",
      badge: runningTaskCount > 0 ? runningTaskCount : undefined,
    };

    const tasksItem: AppNavItem = {
      title: "Tasks",
      href: isAdmin ? "taskmanagement" : "tasks",
      icon: ClipboardList,
      iconClass: "text-emerald-500 dark:text-emerald-400",
    };

    const projectsItem: AppNavItem | null =
      isAdmin || canView("projectmanagement")
        ? {
            title: "Projects",
            href: "projectmanagement",
            icon: FolderOpenDot,
            iconClass: "text-violet-500 dark:text-violet-400",
          }
        : null;

    const boardItem: AppNavItem = {
      title: "Board",
      href: "board",
      icon: Kanban,
      iconClass: "text-sky-500 dark:text-sky-400",
    };

    const canManageOrg =
      isAdmin ||
      canViewAnyReport(authUser, roleContext) ||
      canView("employees") ||
      canView("productivity") ||
      canView("settings") ||
      canView("roles") ||
      canView("departments") ||
      canView("settingsforms");

    const insightItems: AppNavItem[] = [
      // Agent data: the API allows company admins only.
      ...(isRoleAdmin
        ? [
            { title: "Monitoring", href: "monitoring", icon: Gauge, iconClass: "text-indigo-500 dark:text-indigo-400" },
            { title: "Task activity", href: "taskactivity", icon: Activity, iconClass: "text-rose-500 dark:text-rose-400" },
            { title: "Employee activity", href: "employeeactivity", icon: ScanSearch, iconClass: "text-teal-500 dark:text-teal-400" },
            { title: "Apps and websites", href: "appsandwebsites", icon: AppWindow, iconClass: "text-violet-500 dark:text-violet-400" },
            { title: "Productivity", href: "agentproductivity", icon: Target, iconClass: "text-emerald-500 dark:text-emerald-400" },
            { title: "Idle time", href: "agentidle", icon: Coffee, iconClass: "text-orange-500 dark:text-orange-400" },
            { title: "Screenshots", href: "agentscreenshots", icon: Camera, iconClass: "text-amber-500 dark:text-amber-400" },
            { title: "Devices", href: "agentdevices", icon: MonitorSmartphone, iconClass: "text-sky-500 dark:text-sky-400" },
          ]
        : []),
      ...(canManageOrg
        ? [{ title: "All reports", href: "reports", icon: BarChart3, iconClass: "text-cyan-500 dark:text-cyan-400" }]
        : []),
    ];

    const companyItems: AppNavItem[] = canManageOrg
      ? [
          { title: "Employees", href: "employees", icon: CircleUserRound, iconClass: "text-orange-500 dark:text-orange-400" },
          { title: "Settings", href: "settings", icon: Settings, iconClass: "text-slate-500 dark:text-slate-400" },
        ]
      : [];

    const sectionsRaw: AppNavSection[] = [
      {
        label: "Work",
        items: [
          dashboardItem,
          runningTasksItem,
          tasksItem,
          boardItem,
          ...(projectsItem ? [projectsItem] : []),
        ],
      },
      { label: "Insight", items: insightItems },
      { label: "Company", items: companyItems },
    ];

    const canViewHref = (href: string) =>
      canAccessRoute(authUser, href, roleContext);

    const filterByPermission = (items: AppNavItem[]): AppNavItem[] =>
      items
        .map((item) => {
          if (item.children?.length) {
            const children = filterByPermission(item.children);
            if (children.length > 0 || canViewHref(item.href)) {
              return { ...item, children };
            }
            return null;
          }
          return canViewHref(item.href) ? item : null;
        })
        .filter((item): item is AppNavItem => item !== null);

    const sections = sectionsRaw
      .map((section) => ({
        ...section,
        items: filterByPermission(section.items),
      }))
      .filter((section) => section.items.length > 0);

    const flatPrimary: AppNavItem[] = [];
    for (const section of sections) {
      for (const item of section.items) {
        flatPrimary.push(item);
      }
    }

    // Bottom bar: keep the first 4 primary destinations; overflow goes into More.
    const PRIMARY_LIMIT = 4;
    const primaryItems = flatPrimary.slice(0, PRIMARY_LIMIT);
    // The first dashboard is where the Dashboard button goes; the others have no button of their own there.
    const otherDashboards = flatPrimary.find((item) => item.href === dashboardItem.href)?.children?.slice(1) ?? [];
    const moreItems = [...otherDashboards, ...flatPrimary.slice(PRIMARY_LIMIT)];

    return {
      sections,
      primaryItems,
      moreItems,
      otherDashboards,
      isAdmin,
    };
  }, [
    authUser,
    roleContext,
    isRoleAdmin,
    hasRoleContext,
    isManager,
    runningTaskCount,
    userRole,
  ]);
}

export function normalizeAppPage(page: string): string {
  switch (page) {
    case "createproject":
    case "projectdetails":
      return "projectmanagement";
    case "taskdetails":
      return "taskmanagement";
    case "userreport":
      return "employees";
    case "productivitydetails":
      return "productivity";
    case "createrole":
    case "editrole":
      return "roles";
    case "createdepartment":
      return "departments";
    default:
      return page;
  }
}

export function isAppNavItemActive(
  item: AppNavItem,
  activePage: string,
  pathname: string,
  currentView: string
): boolean {
  if (item.href.startsWith("dash-")) {
    const viewKey = item.href.replace("dash-", "");
    return activePage === "admindashboard" && currentView === viewKey;
  }

  if (item.href === "settings") {
    return pathname.startsWith("/app/settings");
  }

  if (
    item.href === "roles" ||
    item.href === "departments" ||
    item.href === "settingsforms"
  ) {
    return activePage === item.href;
  }

  if (activePage === item.href) return true;
  // Task detail pages are shared by the admin and the personal task list.
  if (item.href === "tasks" && activePage === "taskmanagement") return true;

  if (item.children) {
    return item.children.some((child) =>
      isAppNavItemActive(child, activePage, pathname, currentView)
    );
  }

  return false;
}
