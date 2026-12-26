import type { ChecklistItem } from "@/components/form/ListInput";
import { fieldError, isRow, parseFields, type FilledField } from "@/lib/customFields";
import { isBlankHtml } from "@/lib/safeHtml";
import type { ProjectFormTemplateLayout } from "@/services/projectFormTemplateService";
import type { CreateProjectRequest, ProjectDetailsByIdRow } from "@/services/projectService";
import type { CustomTabConfig, Module } from "./types";

export interface FormSection {
  id: string;
  label: string;
  fields: FilledField[];
}

export interface ProjectForm {
  name: string;
  /** HTML */
  description: string;
  status: string;
  priority: string;
  clientName: string;
  category: string;
  siteIds: number[];
  estimatedCost: string;
  estimatedHours: string;
  /** yyyy-MM-dd */
  start: string | null;
  due: string | null;
  tags: string[];
  assigneeIds: string[];
  teamIds: string[];
  modules: Module[];
  checklist: ChecklistItem[];
  fields: FilledField[];
  sections: FormSection[];
}

export const STATUS_OPTIONS = [
  { value: "planning", label: "Planning" },
  { value: "in-progress", label: "In progress" },
  { value: "on-hold", label: "On hold" },
  { value: "completed", label: "Completed" },
  { value: "archived", label: "Archived" },
];
export const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

/** The database reads at most this much text for a description and drops anything longer. */
export const MAX_DESCRIPTION = 4000;

export const EMPTY_PROJECT: ProjectForm = {
  name: "",
  description: "",
  status: "in-progress",
  priority: "medium",
  clientName: "",
  category: "",
  siteIds: [],
  estimatedCost: "",
  estimatedHours: "",
  start: null,
  due: null,
  tags: [],
  assigneeIds: [],
  teamIds: [],
  modules: [],
  checklist: [],
  fields: [],
  sections: [],
};

function toStatus(raw: unknown): string {
  const status = String(raw ?? "").trim().toLowerCase();
  // The old form called work that had not started "pending".
  if (status === "pending") return "planning";
  return STATUS_OPTIONS.some(({ value }) => value === status) ? status : "in-progress";
}

function toPriority(raw: unknown): string {
  const priority = String(raw ?? "").trim().toLowerCase();
  return PRIORITY_OPTIONS.some(({ value }) => value === priority) ? priority : "medium";
}

/** The calendar day, without passing through a time zone. */
const toDay = (raw: unknown) => /^\d{4}-\d{2}-\d{2}/.exec(String(raw ?? ""))?.[0] ?? null;

/** People and teams are stored as numbers, as text or as { id, name }. */
function toIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const ids = raw.map((entry) => Number(isRow(entry) ? (entry.id ?? entry.userId) : entry)).filter((id) => Number.isInteger(id) && id > 0);
  return [...new Set(ids.map(String))];
}

function toModules(raw: unknown): Module[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry, index) => {
    const row: Record<string, unknown> = isRow(entry) ? entry : { title: entry };
    const title = String(row.title ?? "").trim();
    if (!title) return [];
    const inside = Array.isArray(row.submodules) ? row.submodules.filter(isRow) : [];
    return [
      {
        id: String(row.id ?? `module-${index}`),
        title,
        submodules: inside.map((part, partIndex) => ({ id: String(part.id ?? `part-${index}-${partIndex}`), title: String(part.title ?? "") })),
      },
    ];
  });
}

export function toChecklist(raw: unknown): ChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRow).flatMap((row, index) => {
    const title = String(row.title ?? "").trim();
    return title ? [{ id: String(row.id ?? `item-${index}`), title, completed: Boolean(row.completed) }] : [];
  });
}

function toSections(raw: unknown, values?: unknown): FormSection[] {
  if (!Array.isArray(raw)) return [];
  const apart = isRow(values) ? values : {};
  return raw.flatMap((entry, index) => {
    // Older projects kept only the names of their sections.
    const row: Record<string, unknown> = isRow(entry) ? entry : { label: entry };
    const label = String(row.label ?? "").trim();
    if (!label) return [];
    const id = String(row.id ?? `section-${index}`);
    return [{ id, label, fields: parseFields(row.fields, apart[id]) }];
  });
}

export function parseDetails(json: string | null | undefined): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(json || "{}");
    return isRow(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** The parts of a project that live in its details. */
export function readDetails(details: Record<string, unknown>) {
  return {
    tags: Array.isArray(details.tags) ? details.tags.map(String) : [],
    assigneeIds: toIds(details.assigneeIds),
    teamIds: toIds(details.teamIds),
    modules: toModules(details.modules),
    checklist: toChecklist(details.subtasks),
    fields: parseFields(details.customFields, details.customFieldValues),
    sections: toSections(details.customTabs, details.customTabFieldValues),
  };
}

const amount = (value: unknown) => (Number(value) > 0 ? String(Number(value)) : "");

export function fromProject(row: ProjectDetailsByIdRow, siteIds: number[]): ProjectForm {
  return {
    name: row.projectName ?? "",
    description: row.description ?? "",
    status: toStatus(row.status),
    priority: toPriority(row.priority),
    clientName: row.clientName ?? "",
    category: row.category ?? "",
    siteIds,
    estimatedCost: amount(row.estimatedCost),
    estimatedHours: amount(row.estimatedHours),
    start: toDay(row.dueDateStart),
    due: toDay(row.dueDateEnd),
    ...readDetails(parseDetails(row.detailsJson)),
  };
}

/** Old templates also stored sample dates and the tag "Website"; those are not taken over. */
export function fromTemplate(layout: ProjectFormTemplateLayout, name = ""): ProjectForm {
  const defaults = layout.formDefaults ?? {};
  return {
    ...EMPTY_PROJECT,
    name,
    description: String(defaults.projectDescription ?? ""),
    status: toStatus(defaults.status),
    priority: toPriority(defaults.priority ?? EMPTY_PROJECT.priority),
    clientName: String(defaults.clientName ?? ""),
    category: String(defaults.category ?? ""),
    estimatedCost: amount(defaults.estimatedCost),
    estimatedHours: amount(defaults.estimatedHours),
    modules: toModules(layout.modules),
    checklist: toChecklist(layout.subtasks),
    fields: parseFields(layout.customFields),
    sections: toSections(layout.customTabs),
  };
}

const withoutValue = ({ value: _value, ...field }: FilledField) => field;

export function toTemplateLayout(form: ProjectForm): ProjectFormTemplateLayout {
  return {
    formDefaults: {
      projectDescription: isBlankHtml(form.description) ? "" : form.description,
      status: form.status,
      priority: form.priority,
      clientName: form.clientName.trim(),
      category: form.category,
      estimatedCost: form.estimatedCost,
      estimatedHours: form.estimatedHours,
    },
    modules: tidyModules(form.modules),
    subtasks: tidyChecklist(form.checklist).map((item) => ({ ...item, completed: false })),
    customFields: form.fields.map(withoutValue),
    customTabs: form.sections.map((section): CustomTabConfig => ({ ...section, label: section.label.trim(), fields: section.fields.map(withoutValue) })),
  };
}

export const tidyChecklist = (items: ChecklistItem[]) => items.map((item) => ({ ...item, title: item.title.trim() })).filter((item) => item.title);

const tidyModules = (modules: Module[]) =>
  modules
    .map((module) => ({
      ...module,
      title: module.title.trim(),
      submodules: module.submodules.map((part) => ({ ...part, title: part.title.trim() })).filter((part) => part.title),
    }))
    .filter((module) => module.title);

/** Messages by field; extra fields are keyed by their id. */
export type FormErrors = Record<string, string>;

/** `stored` is the project before editing: a saved date can be changed, not removed. */
export function validateProject(form: ProjectForm, stored?: ProjectForm): FormErrors {
  const errors: FormErrors = {};
  if (!form.name.trim()) errors.name = "Give the project a name.";
  else if (form.name.trim().length > 300) errors.name = "Use 300 characters or fewer.";
  if (form.description.length > MAX_DESCRIPTION) errors.description = tooLong(form.description);
  if (stored?.start && !form.start) errors.start = "Choose a start date.";
  if (stored?.due && !form.due) errors.due = "Choose a due date.";
  if (form.start && form.due && form.due < form.start) errors.due = "The due date is before the start date.";
  for (const key of ["estimatedCost", "estimatedHours"] as const) {
    const value = Number(form[key] || 0);
    if (!Number.isFinite(value) || value < 0) errors[key] = "Enter zero or a positive number.";
  }
  for (const section of form.sections) if (!section.label.trim()) errors[section.id] = "Give the section a name.";
  for (const field of [...form.fields, ...form.sections.flatMap((section) => section.fields)]) {
    const problem = fieldError(field);
    if (problem) errors[field.id] = problem;
  }
  return errors;
}

export const tooLong = (html: string) => `This is ${html.length - MAX_DESCRIPTION} characters too long, formatting included. Shorten it, or attach the text as a file.`;

/**
 * What is sent when saving. `details` goes out as an object: the server ignores it as text.
 * What this form does not know about in the stored details is kept.
 */
export function toProjectRequest(form: ProjectForm, storedDetails: Record<string, unknown> = {}): CreateProjectRequest {
  const { customFieldValues: _values, customTabFieldValues: _tabValues, ...kept } = storedDetails;
  const modules = tidyModules(form.modules);
  const name = form.name.trim();
  return {
    projectName: name,
    name,
    description: isBlankHtml(form.description) ? "" : form.description,
    status: form.status,
    priority: form.priority,
    clientName: form.clientName.trim(),
    category: form.category.trim(),
    ...(form.start ? { dueDateStart: form.start } : {}),
    ...(form.due ? { dueDateEnd: form.due } : {}),
    estimatedCost: Number(form.estimatedCost || 0),
    estimatedHours: Number(form.estimatedHours || 0),
    assigneeIds: form.assigneeIds,
    teamIds: form.teamIds,
    tags: form.tags,
    modules: modules.map((module) => module.title),
    customFields: form.fields,
    customTabs: form.sections.map((section) => section.label.trim()),
    details: {
      ...kept,
      assigneeIds: form.assigneeIds.map(Number),
      teamIds: form.teamIds.map(Number),
      tags: form.tags,
      modules,
      subtasks: tidyChecklist(form.checklist),
      customFields: form.fields,
      customTabs: form.sections.map((section) => ({ ...section, label: section.label.trim() })),
    },
  };
}
