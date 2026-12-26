import { createContext, useCallback, useContext, useMemo, useRef } from "react";
import type { MutableRefObject } from "react";
import { matchPath, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { TaskFilterProvider } from "@/contexts/TaskFilterContext";
import { TaskManagementFilterProvider } from "@/contexts/TaskManagementFilterContext";
import { AttendanceFilterProvider } from "@/contexts/AttendanceFilterContext";
import { EmployeeFilterProvider } from "@/contexts/EmployeeFilterContext";
import { ProjectFilterProvider } from "@/contexts/ProjectFilterContext";
import { UsersProvider } from "@/contexts/UsersContext";
import Header from "@/components/Header";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TimerProvider } from "@/context/TimerContext";
import { SessionProvider } from "@/context/SessionContext";
import type { TaskManagementRef } from "@/renderer/features/task/pages/task-management/types";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";

const PAGE_PATHS: Record<string, string> = {
  admindashboard:   "/app/admin",
  "dash-company":     "/app/admin?view=company",
  "dash-employee":    "/app/dashboard",
  "dash-team":        "/app/admin?view=team",
  "dash-project":     "/app/admin?view=project",
  "dash-finance":     "/app/admin?view=finance",
  "dash-management":  "/app/admin?view=management",
  "dash-admin":       "/app/admin?view=admin",
  dashboard: "/app/dashboard",
  runningtasks: "/app/running-tasks",
  board: "/app/board",
  attendance: "/app/attendance",
  employees: "/app/employees",
  tasks: "/app/tasks",
  taskmanagement: "/app/task-management",
  taskdetails: "/app/task-management",
  projectmanagement: "/app/projects",
  createproject: "/app/projects/new",
  screenshot: "/app/screenshots",
  taskactivity: "/app/reports/task-activity",
  employeeactivity: "/app/reports/employee-activity",
  monitoring: "/app/reports/monitoring",
  appsandwebsites: "/app/reports/apps-and-websites",
  agentproductivity: "/app/reports/productivity",
  agentscreenshots: "/app/reports/screenshots",
  agentdevices: "/app/reports/devices",
  agentidle: "/app/reports/idle-time",
  reports: "/app/reports",
  history: "/app/history",
  productivity: "/app/productivity",
  activities: "/app/activities",
  activitydetails: "/app/activities",
  settings: "/app/settings",
  roles: "/app/settings/roles",
  createrole: "/app/settings/roles/new",
  editrole: "/app/settings/roles",
  departments: "/app/settings/departments",
  settingsforms: "/app/settings/forms",
};

const ROUTE_CONFIGS: Array<{
  pageId: string;
  title: string;
  paths: string[];
}> = [
  { pageId: "admindashboard", title: "Admin Dashboard", paths: ["/app/admin", "/app/admin/working-now"] },
  {
    pageId: "dashboard",
    title: "Dashboard",
    paths: ["/app/dashboard"],
  },
  {
    pageId: "runningtasks",
    title: "Running Tasks",
    paths: ["/app/running-tasks"],
  },
  {
    pageId: "board",
    title: "Board",
    paths: ["/app/board"],
  },
  {
    pageId: "attendance",
    title: "Check-in & Check-out Records",
    paths: ["/app/attendance"],
  },
  { pageId: "employees", title: "Employees", paths: ["/app/employees", "/app/employees/:employeeId"] },
  {
    pageId: "userreport",
    title: "User Report",
    paths: ["/app/employees/:userId/report"],
  },
  {
    pageId: "tasks",
    title: "Tasks",
    paths: ["/app/tasks", "/app/tasks/project/:projectId"],
  },
  {
    pageId: "taskmanagement",
    title: "Task Management",
    paths: ["/app/task-management", "/app/task-management/project/:projectId"],
  },
  {
    pageId: "taskdetails",
    title: "Task Details",
    paths: ["/app/task-management/:taskId", "/app/tasks/:taskId"],
  },
  {
    pageId: "projectmanagement",
    title: "Project Management",
    paths: ["/app/projects"],
  },
  {
    pageId: "createproject",
    title: "Create New Project",
    paths: ["/app/projects/new"],
  },
  {
    pageId: "projectdetails",
    title: "Project Details",
    paths: ["/app/projects/:projectId/*"],
  },
  {
    pageId: "screenshot",
    title: "Screenshots",
    paths: ["/app/screenshots"],
  },
  {
    pageId: "taskactivity",
    title: "Task activity",
    paths: ["/app/reports/task-activity"],
  },
  {
    pageId: "monitoring",
    title: "Monitoring",
    paths: ["/app/reports/monitoring"],
  },
  {
    pageId: "agentidle",
    title: "Idle time",
    paths: ["/app/reports/idle-time"],
  },
  {
    pageId: "agentdevices",
    title: "Devices and agent health",
    paths: ["/app/reports/devices"],
  },
  {
    pageId: "agentscreenshots",
    title: "Screenshots",
    paths: ["/app/reports/screenshots"],
  },
  {
    pageId: "agentproductivity",
    title: "Productivity",
    paths: ["/app/reports/productivity"],
  },
  {
    pageId: "appsandwebsites",
    title: "Applications and websites",
    paths: ["/app/reports/apps-and-websites"],
  },
  {
    pageId: "employeeactivity",
    title: "Employee activity",
    paths: ["/app/reports/employee-activity"],
  },
  {
    pageId: "reports",
    title: "Reports",
    paths: [
      "/app/reports",
      "/app/reports/time-logged",
      "/app/reports/attendance",
      "/app/reports/labor-cost",
      "/app/reports/project-status",
      "/app/reports/logged-vs-estimated",
      "/app/reports/overdue-tasks",
      "/app/reports/throughput",
      "/app/reports/meetings",
      "/app/reports/workload",
      "/app/reports/activity-ranking",
      "/app/reports/billable-hours",
      "/app/reports/unassigned-tasks",
      "/app/reports/budget-vs-actual",
      "/app/reports/activity-log",
      "/app/reports/presence",
      "/app/reports/timesheet",
      "/app/reports/deadline-adherence",
      "/app/reports/change-history",
      "/app/reports/scorecard",
      "/app/reports/work-break",
      "/app/reports/project-progress",
      "/app/reports/utilization",
      "/app/reports/idle-break",
      "/app/reports/late-short",
      "/app/reports/budget-burn",
      "/app/reports/team-performance",
    ],
  },
  {
    pageId: "history",
    title: "History",
    paths: ["/app/history"],
  },
  {
    pageId: "productivity",
    title: "Productivity",
    paths: ["/app/productivity"],
  },
  {
    pageId: "productivitydetails",
    title: "Productivity Details",
    paths: ["/app/productivity/:userId"],
  },
  {
    pageId: "activities",
    title: "Activities",
    paths: ["/app/activities"],
  },
  {
    pageId: "activitydashboard",
    title: "Activity Reports Dashboard",
    paths: ["/app/activities/dashboard"],
  },
  {
    pageId: "activitydetails",
    title: "Activity Report Details",
    paths: ["/app/activities/:reportId"],
  },
  {
    pageId: "editrole",
    title: "Edit Role",
    paths: ["/app/settings/roles/:roleId/edit"],
  },
  {
    pageId: "createrole",
    title: "Create Role",
    paths: ["/app/settings/roles/new"],
  },
  {
    pageId: "roles",
    title: "Roles",
    paths: ["/app/settings/roles"],
  },
  {
    pageId: "settings",
    title: "Settings",
    paths: ["/app/settings"],
  },
  {
    pageId: "departments",
    title: "Departments",
    paths: ["/app/settings/departments"],
  },
  {
    pageId: "settingsforms",
    title: "Forms",
    paths: [
      "/app/settings/forms",
      "/app/settings/forms/project/new",
      "/app/settings/forms/project/:templateId",
    ],
  },
];

interface LayoutContextValue {
  taskManagementRef: MutableRefObject<TaskManagementRef | null>;
}

const LayoutContext = createContext<LayoutContextValue | null>(null);

interface LayoutProps {
  onLogout: () => void;
  onCheckOut?: () => void;
}

/** The sidebar component stores its state in this cookie. */
const sidebarStartsOpen = () => !document.cookie.includes("sidebar_state=false");

export default function Layout({ onLogout, onCheckOut }: LayoutProps) {
  const navigate = useNavigate();
  const { attemptNavigation } = useUnsavedChanges();
  const location = useLocation();
  const taskManagementRef = useRef<TaskManagementRef | null>(null);
  const isAdmin = useAppSelector(selectIsAdmin);
  const userRole = useAppSelector(selectAuthUser)?.role || "Employee";

  const currentPage = useMemo(() => {
    const route = ROUTE_CONFIGS.find((config) =>
      config.paths.some((path) => matchPath({ path, end: true }, location.pathname))
    );
    if (route) return route.pageId;
    // Settings and report pages without an entry of their own still belong to their section.
    if (location.pathname.startsWith("/app/settings")) return "settings";
    if (location.pathname.startsWith("/app/reports")) return "reports";
    return isAdmin ? "admindashboard" : "dashboard";
  }, [location.pathname, isAdmin]);

  /** These screens manage their own scrolling and fill the space edge to edge. */
  const fillsHeight = useMemo(() => {
    const path = location.pathname.replace(/\/$/, "");
    return /^\/app\/projects\/[^/]+\/kanban$/.test(path) || path === "/app/board";
  }, [location.pathname]);

  const handlePageChange = useCallback(
    (page: string) => {
      const target = PAGE_PATHS[page] ?? (isAdmin ? "/app/admin" : "/app/dashboard");
      // Go through the unsaved-changes guard so a dirty form asks before leaving.
      attemptNavigation(() => navigate(target));
    },
    [isAdmin, navigate, attemptNavigation]
  );

  return (
    <LayoutContext.Provider value={{ taskManagementRef }}>
      <TimerProvider>
        <SessionProvider>
          <TaskFilterProvider>
            <TaskManagementFilterProvider>
              <AttendanceFilterProvider>
                <EmployeeFilterProvider>
                  <ProjectFilterProvider>
                    <UsersProvider>
                      <SidebarProvider
                        defaultOpen={sidebarStartsOpen()}
                        className="h-svh overflow-hidden bg-background"
                        style={{ "--sidebar-width": "14rem", "--sidebar-width-icon": "4.5rem" } as React.CSSProperties}
                      >
                        <AppSidebar currentPage={currentPage} onPageChange={handlePageChange} userRole={userRole} />
                        <div className="flex min-w-0 flex-1 flex-col">
                          <Header onLogout={onLogout} onCheckOut={onCheckOut} onPageChange={handlePageChange} />
                          <main
                            className={cn(
                              "flex min-h-0 flex-1 flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom,0px))] md:pb-0",
                              fillsHeight ? "overflow-hidden" : "overflow-y-auto"
                            )}
                          >
                            <Outlet />
                          </main>
                        </div>
                        <MobileBottomNav currentPage={currentPage} onPageChange={handlePageChange} userRole={userRole} />
                      </SidebarProvider>
                    </UsersProvider>
                  </ProjectFilterProvider>
                </EmployeeFilterProvider>
              </AttendanceFilterProvider>
            </TaskManagementFilterProvider>
          </TaskFilterProvider>
        </SessionProvider>
      </TimerProvider>
    </LayoutContext.Provider>
  );
}

export function useLayoutContext() {
  const context = useContext(LayoutContext);
  const fallbackRef = useRef<TaskManagementRef | null>(null);

  if (!context) {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[Layout] useLayoutContext used outside of Layout. Falling back to local ref."
      );
    }
    return { taskManagementRef: fallbackRef };
  }

  return context;
}
