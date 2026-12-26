// REFERENCE FILE - Copy this route configuration to your AppRouter.tsx
// This file shows what needs to be added to src/app/routes/AppRouter.tsx

// 1. ADD THIS IMPORT at the top of AppRouter.tsx:
import { ProjectDetailsModule } from "@/modules/project-management/ProjectDetailsModule";

// 2. ADD THIS ROUTE in your Routes section:
// Find where you have:
//   <Route path="/app/projects" element={<ProjectManagementModule />} />
//   <Route path="/app/projects/new" element={<CreateProjectModule />} />
//
// And ADD the ProjectDetails route BETWEEN them like this:

/*
<Route path="/app/projects" element={<ProjectManagementModule />} />
<Route path="/app/projects/:projectId" element={<ProjectDetailsModule />} />  // ADD THIS LINE
<Route path="/app/projects/new" element={<CreateProjectModule />} />
*/

// IMPORTANT: The order matters! 
// - /app/projects/:projectId must come AFTER /app/projects
// - /app/projects/:projectId must come BEFORE /app/projects/new
// This is because React Router matches routes from top to bottom

// Example of complete routing section:
/*
<Routes>
  <Route path="/" element={<Navigate to="/app/admin" replace />} />
  <Route path="/app" element={<Layout />}>
    <Route path="admin" element={<AdminDashboardModule />} />
    <Route path="dashboard" element={<DashboardModule />} />
    <Route path="attendance" element={<AttendanceModule />} />
    <Route path="employees" element={<EmployeesModule />} />
    <Route path="employees/:userId/report" element={<UserReportModule />} />
    <Route path="tasks" element={<TasksModule />} />
    <Route path="task-management" element={<TaskManagementModule />} />
    <Route path="task-management/:taskId" element={<TaskDetailsModule />} />
    <Route path="projects" element={<ProjectManagementModule />} />
    <Route path="projects/:projectId" element={<ProjectDetailsModule />} />  // ADD THIS
    <Route path="projects/new" element={<CreateProjectModule />} />
    <Route path="screenshots" element={<ScreenshotModule />} />
    <Route path="history" element={<HistoryModule />} />
  </Route>
</Routes>
*/
