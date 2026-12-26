import { useCallback, useEffect, useState } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";

import Layout from "@/components/Layout";
import CheckIn from "@/pages/CheckIn";
import Login from "@/pages/Login";
import AuthCallback from "@/pages/AuthCallback";
import { isPkceSsoMode } from "@/lib/ssoRedirectGuard";
import { ssoLogout } from "@/services/oidc";
import Dashboard from "@/pages/Dashboard/index";
import RunningTasks from "@/pages/RunningTasks";
import BoardPage, { ProjectBoardRedirect } from "@/pages/Board";
import AdminDashboard from "@/pages/AdminDashboard";
import WorkingNowPage from "@/pages/AdminDashboard/components/WorkingNowPage";
import CheckInOutPage from "@/pages/CheckInOutPage/index";
import Screenshot from "@/pages/Screenshot";
import History from "@/pages/History";
import ReportsHub from "@/pages/Reports";
import TimeLoggedReport from "@/pages/Reports/TimeLoggedReport";
import TaskActivityReport from "@/pages/Reports/TaskActivityReport";
import EmployeeActivityPage from "@/pages/Reports/EmployeeActivityPage";
import MonitoringOverviewPage from "@/pages/Reports/MonitoringOverviewPage";
import AppsAndSitesPage from "@/pages/Reports/AppsAndSitesPage";
import AgentProductivityPage from "@/pages/Reports/ProductivityPage";
import AgentScreenshotsPage from "@/pages/Reports/ScreenshotsPage";
import DevicesHealthPage from "@/pages/Reports/DevicesHealthPage";
import IdleTimePage from "@/pages/Reports/IdleTimePage";
import AttendanceReport from "@/pages/Reports/AttendanceReport";
import LaborCostReport from "@/pages/Reports/LaborCostReport";
import ProjectStatusReport from "@/pages/Reports/ProjectStatusReport";
import LoggedVsEstimatedReport from "@/pages/Reports/LoggedVsEstimatedReport";
import OverdueTasksReport from "@/pages/Reports/OverdueTasksReport";
import ThroughputReport from "@/pages/Reports/ThroughputReport";
import MeetingsReport from "@/pages/Reports/MeetingsReport";
import WorkloadReport from "@/pages/Reports/WorkloadReport";
import ActivityRankingReport from "@/pages/Reports/ActivityRankingReport";
import BillableHoursReport from "@/pages/Reports/BillableHoursReport";
import UnassignedTasksReport from "@/pages/Reports/UnassignedTasksReport";
import BudgetVsActualReport from "@/pages/Reports/BudgetVsActualReport";
import ActivityLogReport from "@/pages/Reports/ActivityLogReport";
import PresenceReport from "@/pages/Reports/PresenceReport";
import TimesheetReport from "@/pages/Reports/TimesheetReport";
import DeadlineAdherenceReport from "@/pages/Reports/DeadlineAdherenceReport";
import ChangeHistoryReport from "@/pages/Reports/ChangeHistoryReport";
import ScorecardReport from "@/pages/Reports/ScorecardReport";
import WorkBreakReport from "@/pages/Reports/WorkBreakReport";
import ProjectProgressReport from "@/pages/Reports/ProjectProgressReport";
import UtilizationReport from "@/pages/Reports/UtilizationReport";
import IdleBreakReport from "@/pages/Reports/IdleBreakReport";
import LateShortReport from "@/pages/Reports/LateShortReport";
import BudgetBurnReport from "@/pages/Reports/BudgetBurnReport";
import TeamPerformanceReport from "@/pages/Reports/TeamPerformanceReport";
import {
  EmployeeDetailsModule,
  EmployeesModule,
  UserReportModule,
} from "@/renderer/features/employee";
import {
  TaskDetailsModule,
  TaskManagementModule,
  CompanyTasksPage,
  MyTasksPage,
  TaskManagementProjectListPage,
  TasksModule,
} from "@/renderer/features/task";
import { ProtectedRoute } from "@/app/routes/ProtectedRoute";
import { UnsavedChangesProvider } from "@/contexts/UnsavedChangesContext";
import { sessionService } from "@/services/sessionService";
import { toast } from "sonner";
import { hasActiveWorkSession } from "@/lib/workSessionGuard";
import { clearWorkSessionCache } from "@/lib/endSessionOnLogout";
import Loading from "./Loading";
import {
  CreateProjectModule,
  ProjectCollaboratorsPage,
  ProjectDetailsModule,
  ProjectFilesPage,
  ProjectKanbanPage,
  ProjectListPage,
  ProjectManagementPage,
  ProjectOverviewPage,
  ProjectTimelinePage,
  ProjectLogsPage,
} from "@/renderer/features/project-management";
import ActivitiesPage from "@/pages/Activities";
import ReportDetailsPage from "@/pages/Activities/ReportDetailsPage";
import ActivityDashboardPage from "@/pages/Activities/ActivityDashboardPage";
import SettingsLayout from "@/pages/Settings/SettingsLayout";
import AgentsPage from "@/pages/Settings/AgentsPage";
import RolesListPage from "@/pages/Settings/RolesListPage";
import CreateRolePage from "@/pages/Settings/CreateRolePage";
import EditRolePage from "@/pages/Settings/EditRolePage";
import DepartmentsListPage from "@/pages/Settings/DepartmentsListPage";
import ProjectCategoriesListPage from "@/pages/Settings/ProjectCategoriesListPage";
import SitesListPage from "@/pages/Settings/SitesListPage";
import CompanyProfilePage from "@/pages/Settings/CompanyProfilePage";
import CompanyFormsPage from "@/pages/Settings/CompanyFormsPage";
import BrandingPage from "@/pages/Settings/BrandingPage";
import { ProjectFormTemplateModule } from "@/modules/settings/ProjectFormTemplateModule";
import ProductivityPage from "@/pages/Productivity";
import ProductivityDetailsPage from "@/pages/Productivity/Details";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { apiService } from "@/services/api";
import {
  bootstrapAuthThunk,
  logoutThunk,
  refreshRoleContextThunk,
  selectHasSession,
  selectIsAdmin,
} from "@/store/authSlice";

export function AppRouter() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const hasSession = useAppSelector(selectHasSession);
  const isAdmin = useAppSelector(selectIsAdmin);

  useEffect(() => {
    const checkAuthStatus = async () => {
      const authSnapshot = await dispatch(bootstrapAuthThunk()).unwrap();

      if (authSnapshot.token && authSnapshot.user) {
        await dispatch(refreshRoleContextThunk());

        const currentSession = sessionService.getCurrentSession();
        if (currentSession && window.electronAPI?.setCheckedIn) {
          await window.electronAPI.setCheckedIn();
          console.log(
            "✅ [APP] Restored check-in state - Close button disabled"
          );
        }

      }

      setIsBootstrapping(false);
    };

    void checkAuthStatus();
  }, [dispatch]);

  useEffect(() => {
    if (isBootstrapping) return;
    if (hasSession && location.pathname === "/login") {
      navigate("/app", { replace: true });
    }
  }, [hasSession, isBootstrapping, location.pathname, navigate]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (
        event.key === null ||
        event.key === "auth_token" ||
        event.key === "user_data"
      ) {
        void dispatch(bootstrapAuthThunk());
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [dispatch]);

  useEffect(() => {
    const handleUploadAttempt = (_event: any, data: any) => {
      console.log("🌐 [RENDERER] Upload attempt received:", data);

      if (data.type === "upload-start") {
        console.log(
          "🌐 [RENDERER] ==========================================="
        );
        console.log("🌐 [RENDERER] UPLOAD STARTED");
        console.log(
          "🌐 [RENDERER] ==========================================="
        );
        console.log("🌐 [RENDERER] API URL:", data.data.apiUrl);
        console.log("🌐 [RENDERER] Filename:", data.data.filename);
        console.log("🌐 [RENDERER] User ID:", data.data.userId);
        console.log("🌐 [RENDERER] Session ID:", data.data.sessionId);
        console.log("🌐 [RENDERER] Employee Name:", data.data.empName);
        console.log("🌐 [RENDERER] Timestamp:", data.timestamp);
        console.log(
          "🌐 [RENDERER] ==========================================="
        );
      } else if (data.type === "upload-complete") {
        console.log(
          "🌐 [RENDERER] ==========================================="
        );
        console.log("🌐 [RENDERER] UPLOAD COMPLETED");
        console.log(
          "🌐 [RENDERER] ==========================================="
        );
        console.log("🌐 [RENDERER] Success:", data.result.success);
        console.log("🌐 [RENDERER] Message:", data.result.message);
        console.log("🌐 [RENDERER] Error:", data.result.error);
        console.log("🌐 [RENDERER] Status Code:", data.result.statusCode);
        console.log("🌐 [RENDERER] Timestamp:", data.timestamp);
        console.log(
          "🌐 [RENDERER] ==========================================="
        );
      } else if (data.type === "upload-error") {
        console.log(
          "🌐 [RENDERER] ==========================================="
        );
        console.log("🌐 [RENDERER] UPLOAD ERROR");
        console.log(
          "🌐 [RENDERER] ==========================================="
        );
        console.log("🌐 [RENDERER] Error:", data.error);
        console.log("🌐 [RENDERER] Timestamp:", data.timestamp);
        console.log(
          "🌐 [RENDERER] ==========================================="
        );
      }
    };

    if (window.electronAPI && "onUploadAttempt" in window.electronAPI) {
      (window.electronAPI as any).onUploadAttempt?.(handleUploadAttempt);
    }

    return () => {
      if (window.electronAPI && "removeUploadAttempt" in window.electronAPI) {
        (window.electronAPI as any).removeUploadAttempt?.(handleUploadAttempt);
      }
    };
  }, []);

  const handleLoginSuccess = useCallback(() => {
    navigate(isAdmin ? "/app" : "/checkin", { replace: true });
  }, [isAdmin, navigate]);

  const handleCheckIn = useCallback(() => {
    navigate("/app", { replace: true });
  }, [navigate]);

  const handleLogout = useCallback(() => {
    // Clear the local user cache SYNCHRONOUSLY (no Redux dispatch → no re-render),
    // then hand the whole window to the BFF sign-out. Dispatching logout state here
    // would flip hasSession=false, re-render to /login, and its auto-SSO effect
    // would race this navigation — landing on oauth-start while the central session
    // is STILL alive → a silent re-login. Firing the logout navigation as the only
    // side effect guarantees the browser reaches /bff/auth/logout first, which
    // clears the BFF cookie AND bounces through the central /oauth/logout (Single
    // Log-Out + branded sign-out screen) before any re-auth can happen.
    // Hard gate, not just a dialog: checking out writes the user's working
    // hours, so it must be a deliberate action rather than a side effect of
    // signing out. The dialog explains this; this guard also covers any other
    // caller (keyboard shortcut, a future menu entry) reaching handleLogout.
    if (!isAdmin && hasActiveWorkSession()) {
      toast.error("Check out first", {
        description: "End your work session before signing out.",
      });
      navigate(isAdmin ? "/app/admin" : "/app/dashboard");
      return;
    }

    apiService.logout();
    // The session is already closed by check-out; this only sweeps up any local
    // leftovers so the next sign-in cannot resume a stale clock.
    clearWorkSessionCache();
    // winserv19 / PKCE dev has no local BFF — end the central session via SIAMS
    // logout instead of /bff/auth/logout (which ECONNREFUSED on :5080).
    if (isPkceSsoMode()) {
      ssoLogout();
      return;
    }
    window.location.assign("/bff/auth/logout");
  }, [isAdmin, navigate]);

  const handleCheckOut = useCallback(() => {
    void dispatch(logoutThunk());
    navigate("/login", { replace: true });
  }, [dispatch, navigate]);

  if (isBootstrapping) {
    return <Loading />;
  }

  return (
    <UnsavedChangesProvider>
    <Routes>
      <Route
        path="/login"
        element={<Login onLoginSuccess={handleLoginSuccess} />}
      />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route
        path="/checkin"
        element={
          <ProtectedRoute isAuthenticated={hasSession}>
            {isAdmin ? (
              <Navigate to="/app" replace />
            ) : (
              <CheckIn onCheckIn={handleCheckIn} onLogout={handleLogout} />
            )}
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/*"
        element={
          <ProtectedRoute isAuthenticated={hasSession}>
            <Layout onLogout={handleLogout} onCheckOut={handleCheckOut} />
          </ProtectedRoute>
        }
      >
        <Route
          index
          element={
            <Navigate to={isAdmin ? "/app/admin" : "/app/dashboard"} replace />
          }
        />
        <Route
          path="running-tasks"
          element={<RunningTasks />}
          handle={{ pageId: "runningtasks", title: "Running Tasks" }}
        />
        <Route
          path="board"
          element={<BoardPage />}
          handle={{ pageId: "board", title: "Board" }}
        />
        <Route
          path="dashboard"
          element={
            isAdmin ? (
              <Navigate to="/app/admin" replace />
            ) : (
              <Dashboard onCheckOut={handleCheckOut} />
            )
          }
          handle={{ pageId: "dashboard", title: "Dashboard" }}
        />
        <Route
          path="admin"
          element={<AdminDashboard />}
          handle={{ pageId: "admindashboard", title: "Admin Dashboard" }}
        />
        <Route
          path="admin/working-now"
          element={<WorkingNowPage />}
          handle={{ pageId: "admindashboard", title: "Working now" }}
        />
        <Route
          path="attendance"
          element={<CheckInOutPage />}
          handle={{
            pageId: "attendance",
            title: "Check-in & Check-out Records",
          }}
        />
        <Route
          path="employees"
          element={<EmployeesModule />}
          handle={{ pageId: "employees", title: "Employees" }}
        />
        <Route
          path="employees/:employeeId"
          element={<EmployeeDetailsModule />}
          handle={{ pageId: "employeedetails", title: "Employee Details" }}
        />
        <Route
          path="employees/:userId/report"
          element={<UserReportModule />}
          handle={{ pageId: "userreport", title: "User Report" }}
        />
        <Route
          path="tasks"
          element={<TasksModule />}
          handle={{ pageId: "tasks", title: "Tasks" }}
        >
          <Route
            index
            element={isAdmin ? <Navigate to="/app/task-management" replace /> : <MyTasksPage />}
          />
          <Route path="project" element={<Navigate to="/app/tasks" replace />} />
          <Route
            path="project/:projectId"
            element={<ProjectBoardRedirect />}
            handle={{ pageId: "tasks", title: "Project Tasks" }}
          />
          <Route
            path=":taskId"
            element={<TaskDetailsModule />}
            handle={{ pageId: "taskdetails", title: "Task Details" }}
          />
        </Route>
        <Route
          path="task-management"
          element={
            isAdmin ? (
              <TaskManagementModule />
            ) : (
              <Navigate to="/app/tasks" replace />
            )
          }
          handle={{ pageId: "taskmanagement", title: "Task Management" }}
        >
          <Route index element={<CompanyTasksPage />} />
          <Route path="project" element={<TaskManagementProjectListPage />} />
          <Route
            path="project/:projectId"
            element={<ProjectBoardRedirect />}
            handle={{ pageId: "taskmanagement", title: "Project Tasks" }}
          />
          <Route
            path=":taskId"
            element={<TaskDetailsModule />}
            handle={{ pageId: "taskdetails", title: "Task Details" }}
          />
        </Route>
        <Route
          path="projects"
          element={<ProjectManagementPage />}
          handle={{ pageId: "projectmanagement", title: "Project Management" }}
        />
        <Route
          path="projects/new"
          element={<CreateProjectModule />}
          handle={{ pageId: "createproject", title: "Create New Project" }}
        />
        <Route
          path="projects/:projectId/edit"
          element={<CreateProjectModule />}
          handle={{ pageId: "editproject", title: "Edit Project" }}
        />
        <Route
          path="projects/:projectId"
          element={<ProjectDetailsModule />}
          handle={{ pageId: "projectdetails", title: "Project Details" }}
        >
          <Route index element={<Navigate to="overview" replace />} />
          <Route path="overview" element={<ProjectOverviewPage />} />
          <Route path="list" element={<ProjectListPage />} />
          <Route path="kanban" element={<ProjectKanbanPage />} />
          <Route path="timeline" element={<ProjectTimelinePage />} />
          <Route path="logs" element={<ProjectLogsPage />} />
          <Route path="files" element={<ProjectFilesPage />} />
          <Route path="collaborators" element={<ProjectCollaboratorsPage />} />
        </Route>
        <Route
          path="reports"
          element={<ReportsHub />}
          handle={{ pageId: "reports", title: "Reports" }}
        />
        <Route
          path="reports/time-logged"
          element={<TimeLoggedReport />}
          handle={{ pageId: "reports", title: "Time Logged Summary" }}
        />
        <Route
          path="reports/task-activity"
          element={<TaskActivityReport />}
          handle={{ pageId: "reports", title: "Task Activity" }}
        />
        <Route
          path="reports/monitoring"
          element={<MonitoringOverviewPage />}
          handle={{ pageId: "reports", title: "Monitoring" }}
        />
        <Route
          path="reports/idle-time"
          element={<IdleTimePage />}
          handle={{ pageId: "reports", title: "Idle Time" }}
        />
        <Route
          path="reports/devices"
          element={<DevicesHealthPage />}
          handle={{ pageId: "reports", title: "Devices and Agent Health" }}
        />
        <Route
          path="reports/screenshots"
          element={<AgentScreenshotsPage />}
          handle={{ pageId: "reports", title: "Screenshots" }}
        />
        <Route
          path="reports/productivity"
          element={<AgentProductivityPage />}
          handle={{ pageId: "reports", title: "Productivity" }}
        />
        <Route
          path="reports/apps-and-websites"
          element={<AppsAndSitesPage />}
          handle={{ pageId: "reports", title: "Applications and Websites" }}
        />
        <Route
          path="reports/employee-activity"
          element={<EmployeeActivityPage />}
          handle={{ pageId: "reports", title: "Employee Activity" }}
        />
        <Route
          path="reports/attendance"
          element={<AttendanceReport />}
          handle={{ pageId: "reports", title: "Attendance Register" }}
        />
        <Route
          path="reports/labor-cost"
          element={<LaborCostReport />}
          handle={{ pageId: "reports", title: "Labor Cost" }}
        />
        <Route
          path="reports/project-status"
          element={<ProjectStatusReport />}
          handle={{ pageId: "reports", title: "Project Status Overview" }}
        />
        <Route
          path="reports/logged-vs-estimated"
          element={<LoggedVsEstimatedReport />}
          handle={{ pageId: "reports", title: "Logged vs Estimated" }}
        />
        <Route
          path="reports/overdue-tasks"
          element={<OverdueTasksReport />}
          handle={{ pageId: "reports", title: "Overdue Tasks" }}
        />
        <Route
          path="reports/throughput"
          element={<ThroughputReport />}
          handle={{ pageId: "reports", title: "Task Throughput" }}
        />
        <Route
          path="reports/meetings"
          element={<MeetingsReport />}
          handle={{ pageId: "reports", title: "Meetings Summary" }}
        />
        <Route
          path="reports/workload"
          element={<WorkloadReport />}
          handle={{ pageId: "reports", title: "Workload Balance" }}
        />
        <Route
          path="reports/activity-ranking"
          element={<ActivityRankingReport />}
          handle={{ pageId: "reports", title: "Activity Ranking" }}
        />
        <Route
          path="reports/billable-hours"
          element={<BillableHoursReport />}
          handle={{ pageId: "reports", title: "Billable Hours" }}
        />
        <Route
          path="reports/unassigned-tasks"
          element={<UnassignedTasksReport />}
          handle={{ pageId: "reports", title: "Unassigned Tasks" }}
        />
        <Route
          path="reports/budget-vs-actual"
          element={<BudgetVsActualReport />}
          handle={{ pageId: "reports", title: "Budget vs Actual" }}
        />
        <Route
          path="reports/activity-log"
          element={<ActivityLogReport />}
          handle={{ pageId: "reports", title: "Org Activity Log" }}
        />
        <Route
          path="reports/presence"
          element={<PresenceReport />}
          handle={{ pageId: "reports", title: "Presence" }}
        />
        <Route
          path="reports/timesheet"
          element={<TimesheetReport />}
          handle={{ pageId: "reports", title: "Timesheet" }}
        />
        <Route
          path="reports/deadline-adherence"
          element={<DeadlineAdherenceReport />}
          handle={{ pageId: "reports", title: "Deadline Adherence" }}
        />
        <Route
          path="reports/change-history"
          element={<ChangeHistoryReport />}
          handle={{ pageId: "reports", title: "Change History" }}
        />
        <Route
          path="reports/scorecard"
          element={<ScorecardReport />}
          handle={{ pageId: "reports", title: "Individual Scorecard" }}
        />
        <Route
          path="reports/work-break"
          element={<WorkBreakReport />}
          handle={{ pageId: "reports", title: "Working vs Break" }}
        />
        <Route
          path="reports/project-progress"
          element={<ProjectProgressReport />}
          handle={{ pageId: "reports", title: "Project Progress" }}
        />
        <Route
          path="reports/utilization"
          element={<UtilizationReport />}
          handle={{ pageId: "reports", title: "Utilization" }}
        />
        <Route
          path="reports/idle-break"
          element={<IdleBreakReport />}
          handle={{ pageId: "reports", title: "Idle / Break Analysis" }}
        />
        <Route
          path="reports/late-short"
          element={<LateShortReport />}
          handle={{ pageId: "reports", title: "Late / Short-day" }}
        />
        <Route
          path="reports/budget-burn"
          element={<BudgetBurnReport />}
          handle={{ pageId: "reports", title: "Budget Burn" }}
        />
        <Route
          path="reports/team-performance"
          element={<TeamPerformanceReport />}
          handle={{ pageId: "reports", title: "Team Performance" }}
        />
        <Route
          path="screenshots"
          element={<Screenshot />}
          handle={{ pageId: "screenshot", title: "Screenshots" }}
        />
        <Route
          path="history"
          element={<History onLogout={handleLogout} />}
          handle={{ pageId: "history", title: "History" }}
        />
        <Route
          path="productivity"
          element={<ProductivityPage />}
          handle={{ pageId: "productivity", title: "Productivity" }}
        />
        <Route
          path="productivity/:userId"
          element={<ProductivityDetailsPage />}
          handle={{ pageId: "productivitydetails", title: "Productivity Details" }}
        />
        <Route path="settings" element={<SettingsLayout />}>
          <Route index element={<Navigate to="/app/settings/roles" replace />} />
          <Route
            path="roles"
            element={<RolesListPage />}
            handle={{ pageId: "roles", title: "Roles" }}
          />
          <Route
            path="roles/new"
            element={<CreateRolePage />}
            handle={{ pageId: "createrole", title: "Create Role" }}
          />
          <Route
            path="roles/:roleId/edit"
            element={<EditRolePage />}
            handle={{ pageId: "editrole", title: "Edit Role" }}
          />
          <Route
            path="departments"
            element={<DepartmentsListPage />}
            handle={{ pageId: "departments", title: "Departments" }}
          />
          <Route
            path="agents"
            element={<AgentsPage />}
            handle={{ pageId: "agents", title: "Agents & Devices" }}
          />
          <Route
            path="departments/new"
            element={<Navigate to="/app/settings/departments" replace />}
          />
          <Route
            path="project-categories"
            element={<ProjectCategoriesListPage />}
            handle={{ pageId: "projectcategories", title: "Project Categories" }}
          />
          <Route
            path="sites"
            element={<SitesListPage />}
            handle={{ pageId: "sites", title: "Sites" }}
          />
          <Route
            path="company"
            element={<CompanyProfilePage />}
            handle={{ pageId: "company", title: "Company Profile" }}
          />
          <Route
            path="branding"
            element={<BrandingPage />}
            handle={{ pageId: "branding", title: "Branding" }}
          />
          <Route
            path="forms"
            element={<CompanyFormsPage />}
            handle={{ pageId: "settingsforms", title: "Forms" }}
          />
          <Route
            path="forms/project/:templateId"
            element={<ProjectFormTemplateModule />}
            handle={{ pageId: "settingsforms", title: "Forms" }}
          />
        </Route>
        <Route
          path="activities"
          element={<ActivitiesPage />}
          handle={{ pageId: "activities", title: "Activities" }}
        />
        <Route
          path="activities/dashboard"
          element={<ActivityDashboardPage />}
          handle={{ pageId: "activitydashboard", title: "Activity Reports Dashboard" }}
        />
        <Route
          path="activities/:reportId"
          element={<ReportDetailsPage />}
          handle={{ pageId: "activitydetails", title: "Activity Report Details" }}
        />
        <Route
          path="*"
          element={
            <Navigate to={isAdmin ? "/app/admin" : "/app/dashboard"} replace />
          }
        />
      </Route>
      <Route
        path="/"
        element={<Navigate to={hasSession ? "/app" : "/login"} replace />}
      />
      <Route
        path="*"
        element={<Navigate to={hasSession ? "/app" : "/login"} replace />}
      />
    </Routes>
    </UnsavedChangesProvider>
  );
}

export default AppRouter;
