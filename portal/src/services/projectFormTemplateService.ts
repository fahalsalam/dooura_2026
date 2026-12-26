import type { CustomField } from "@/lib/customFields";
import type { CustomTabConfig, Module } from "@/renderer/features/project-management/pages/create-project/types";

/** What a new project starts with. Older templates hold more than this. */
export interface ProjectFormDefaults {
  projectDescription?: string;
  status?: string;
  priority?: string;
  clientName?: string;
  category?: string;
  estimatedCost?: string;
  estimatedHours?: string;
}

export interface ProjectFormSubtask {
  id: string;
  title: string;
  completed: boolean;
}

/**
 * Serializable layout for the Create Project screen.
 * Stored inside API `projectJson` under `layout`.
 */
export interface ProjectFormTemplateLayout {
  formDefaults: ProjectFormDefaults;
  modules: Module[];
  customFields: CustomField[];
  customTabs: CustomTabConfig[];
  subtasks: ProjectFormSubtask[];
}

export interface ProjectFormTemplateRecord {
  id: string;
  name: string;
  layout: ProjectFormTemplateLayout;
  updatedAt: string;
  /** When loaded from API */
  serverTemplateId?: number;
  isActive?: boolean;
  /** Original API string (for toggling active without reshaping JSON) */
  projectJson?: string;
}

/** Baseline layout matching the current product defaults */
export function getBuiltInDefaultProjectLayout(): ProjectFormTemplateLayout {
  return {
    formDefaults: {},
    modules: [],
    customFields: [],
    customTabs: [],
    subtasks: [],
  };
}

export function newProjectFormTemplateId(): string {
  return `tmpl_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
