/**
 * Route helpers for task detail pages.
 *
 * Lives here rather than beside a component because more than one piece of
 * chrome needs to know "is the user already looking at this task?" - currently
 * the header's active-task chip.
 */

/**
 * The task whose detail page is currently open, or null.
 *
 * Covers every task-detail route the router defines - both the "tasks" and
 * "task-management" sections, each with a bare and a project-scoped form:
 *     /app/tasks/:taskId
 *     /app/tasks/project/:projectId/:taskId
 *     /app/task-management/:taskId
 *     /app/task-management/project/:projectId/:taskId
 */
export function openTaskIdFromPath(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, "");
  const m = clean.match(
    /^\/app\/(?:tasks|task-management)\/(?:project\/[^/]+\/)?([^/]+)$/,
  );
  if (!m) return null;
  // "/app/tasks/project" is the project LIST, not a task.
  return m[1] === "project" ? null : m[1];
}
