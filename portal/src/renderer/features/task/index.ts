export { TasksModule } from "@/renderer/features/task/routes/TasksModule";
export { TaskManagementModule } from "@/renderer/features/task/routes/TaskManagementModule";
export { TaskDetailsModule } from "@/renderer/features/task/routes/TaskDetailsModule";

export { default as TasksPage } from "@/renderer/features/task/pages/tasks";
export { default as MyTasksPage } from "@/renderer/features/task/pages/my-tasks";
export { default as CompanyTasksPage } from "@/renderer/features/task/pages/company-tasks";
export { default as TaskManagementProjectListPage } from "@/renderer/features/task/pages/task-management/TaskManagementProjectList";
export { default as TasksTaskDetailsPage } from "@/renderer/features/task/pages/tasks/TaskDetails";
export { default as UnifiedTaskDetailsPage } from "@/renderer/features/task/task-details/TaskDetailsPage";

export * from "@/renderer/features/task/api/hooks";
export * from "@/renderer/features/task/api/queryKeys";
