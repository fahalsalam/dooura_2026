export const projectManagementQueryKeys = {
  all: ["project-management"] as const,
  projects: () => [...projectManagementQueryKeys.all, "projects"] as const,
  projectDetails: (projectId: number) =>
    [...projectManagementQueryKeys.all, "project-details", projectId] as const,
  projectCollaborators: (projectId: number) =>
    [...projectManagementQueryKeys.all, "project-collaborators", projectId] as const,
  projectTasks: (projectId: number) =>
    [...projectManagementQueryKeys.all, "project-tasks", projectId] as const,
  projectKanbanColumns: (projectId: number) =>
    [...projectManagementQueryKeys.all, "project-kanban-columns", projectId] as const,
  projectAssignedUsers: (projectId: number) =>
    [...projectManagementQueryKeys.all, "project-assigned-users", projectId] as const,
  projectLogs: (projectId: number) =>
    [...projectManagementQueryKeys.all, "project-logs", projectId] as const,
  projectTimeSummary: (projectId: number) =>
    [...projectManagementQueryKeys.all, "project-time-summary", projectId] as const,
  projectNotes: (projectId: number) =>
    [...projectManagementQueryKeys.all, "project-notes", projectId] as const,
  projectTaskTags: (projectId: number) =>
    [...projectManagementQueryKeys.all, "project-task-tags", projectId] as const,
  createProjectUsersTeams: () =>
    [...projectManagementQueryKeys.all, "create-project-users-teams"] as const,
  createProjectEditDetails: (projectId: number) =>
    [...projectManagementQueryKeys.all, "create-project-edit-details", projectId] as const,
  userAssignedProjects: (userId: number) =>
    [...projectManagementQueryKeys.all, "user-assigned-projects", userId] as const,
};
