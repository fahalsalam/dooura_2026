export const taskFeatureQueryKeys = {
  all: ["task-feature"] as const,
  assignedTasks: (userId: number) =>
    [...taskFeatureQueryKeys.all, "assigned-tasks", userId] as const,
  adminTasks: (filtersKey: string) =>
    [...taskFeatureQueryKeys.all, "admin-tasks", filtersKey] as const,
};
