/** Query keys for project form template APIs (invalidate `all` after any mutation). */
export const projectTemplateKeys = {
  all: ["project-templates"] as const,
  lists: () => [...projectTemplateKeys.all, "list"] as const,
  activeLayout: () => [...projectTemplateKeys.all, "active-layout"] as const,
  detail: (id: string) => [...projectTemplateKeys.all, "detail", id] as const,
};
