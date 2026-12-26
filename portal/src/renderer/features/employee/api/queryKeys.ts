export const employeeFeatureQueryKeys = {
  all: ["employee-feature"] as const,
  employees: () => [...employeeFeatureQueryKeys.all, "employees"] as const,
  teams: () => [...employeeFeatureQueryKeys.all, "teams"] as const,
  employeeAssignedTasks: (employeeId: number) =>
    [...employeeFeatureQueryKeys.all, "employee-assigned-tasks", employeeId] as const,
  userReportScreenshots: (userId: number, page: number, pageSize: number) =>
    [...employeeFeatureQueryKeys.all, "user-report-screenshots", userId, page, pageSize] as const,
  userReportActivityLogs: (deviceName: string, minutesBack: number) =>
    [...employeeFeatureQueryKeys.all, "user-report-activity-logs", deviceName, minutesBack] as const,
};
