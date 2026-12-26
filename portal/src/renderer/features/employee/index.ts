export { EmployeesModule } from "@/renderer/features/employee/routes/EmployeesModule";
export { EmployeeDetailsModule } from "@/renderer/features/employee/routes/EmployeeDetailsModule";
export { UserReportModule } from "@/renderer/features/employee/routes/UserReportModule";

export { default as EmployeeManagementPage } from "@/renderer/features/employee/pages/employee-management";
export { default as EmployeeDetailsPage } from "@/renderer/features/employee/pages/employee-management/EmployeeDetails";
export { default as UserReportPage } from "@/renderer/features/employee/pages/user-report";

export { useEmployeeDashboard } from "@/renderer/features/employee/dashboard/hooks/useEmployeeDashboard";
export { useEmployeeMyTasks } from "@/renderer/features/employee/dashboard/hooks/useEmployeeMyTasks";
export { useEmployeeAssignedProjects } from "@/renderer/features/employee/dashboard/hooks/useEmployeeAssignedProjects";
export { useEmployeeActivityStream } from "@/renderer/features/employee/dashboard/hooks/useEmployeeActivityStream";
export { useManagementEmployeeUtilization } from "@/renderer/features/employee/dashboard/hooks/useManagementEmployeeUtilization";

export * from "@/renderer/features/employee/api/hooks";
export * from "@/renderer/features/employee/api/queryKeys";
