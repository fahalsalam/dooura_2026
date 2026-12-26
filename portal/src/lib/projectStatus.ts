import type { ProjectStatus } from "@/renderer/features/project-management/pages/types";

export const PROJECT_STATUSES: ProjectStatus[] = ["active", "planning", "on-hold", "completed", "archived"];

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; dot: string }> = {
  active: { label: "In progress", dot: "bg-brand" },
  planning: { label: "Planning", dot: "bg-neutral-mark" },
  "on-hold": { label: "On hold", dot: "bg-muted-foreground" },
  completed: { label: "Completed", dot: "bg-success" },
  archived: { label: "Archived", dot: "bg-border" },
};

const FROM_API: Record<string, ProjectStatus> = {
  "in-progress": "active",
  active: "active",
  planning: "planning",
  // Set by the old project form, for work that has not started.
  pending: "planning",
  "on-hold": "on-hold",
  completed: "completed",
  archived: "archived",
};

export const toProjectStatus = (raw?: string | null): ProjectStatus => FROM_API[raw ?? ""] ?? "active";
