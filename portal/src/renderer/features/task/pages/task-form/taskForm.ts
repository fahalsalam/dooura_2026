import type { ChecklistItem } from "@/components/form/ListInput";
import { dayKey } from "@/components/form/DatePicker";
import { fieldError, type FilledField } from "@/lib/customFields";
import { isBlankHtml } from "@/lib/safeHtml";
import { MAX_DESCRIPTION, tidyChecklist, tooLong } from "@/renderer/features/project-management/pages/create-project/projectForm";
import type { CreateProjectTaskRequest, UpdateProjectTaskRequest } from "@/services/project-task-service";
import type { AdminTask } from "@/types/adminTask";

export interface TaskForm {
  title: string;
  projectId: string;
  /** HTML */
  description: string;
  /** As stored: may be one of the project's own lists. */
  status: string;
  priority: string;
  /** yyyy-MM-dd */
  start: string | null;
  due: string | null;
  estimatedHours: string;
  assigneeIds: string[];
  tags: string[];
  checklist: ChecklistItem[];
  fields: FilledField[];
}

export const TASK_PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

/** Employees only see tasks they are assigned to, so theirs start with themselves: pass `assigneeId`. */
export const newTask = (projectId = "", assigneeId = 0): TaskForm => ({
  title: "",
  projectId,
  description: "",
  status: "to-do",
  priority: "medium",
  start: dayKey(new Date()),
  due: null,
  estimatedHours: "",
  assigneeIds: assigneeId > 0 ? [String(assigneeId)] : [],
  tags: [],
  checklist: [],
  fields: [],
});

export function fromTask(task: AdminTask & { projectId?: string }, subtasks: ChecklistItem[]): TaskForm {
  return {
    title: task.title,
    projectId: Number(task.projectId) > 0 ? String(task.projectId) : "",
    description: task.description ?? "",
    status: task.rawStatus || "to-do",
    priority: task.priority,
    start: dayKey(task.startDate),
    due: dayKey(task.dueDate),
    estimatedHours: Number(task.estimatedHours) > 0 ? String(Number(task.estimatedHours)) : "",
    assigneeIds: [...new Set((task.assignee ?? []).map((person) => Number(person.id)).filter((id) => id > 0).map(String))],
    tags: task.tags,
    checklist: subtasks.map(({ id, title, completed }) => ({ id, title, completed })),
    fields: task.customFields ?? [],
  };
}

type RequiredKey = "projectId" | "description" | "start" | "due" | "estimatedHours";

/** A new task needs all of these. An older one that never had them can be saved as it is. */
export function isRequired(key: RequiredKey, before?: TaskForm) {
  if (!before) return true;
  return key === "description" ? !isBlankHtml(before.description) : !!before[key];
}

/** Messages by field; extra fields are keyed by their id. `before` is the stored task when editing. */
export function validateTask(form: TaskForm, before?: TaskForm): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.title.trim()) errors.title = "Give the task a name.";
  else if (form.title.trim().length > 500) errors.title = "Use 500 characters or fewer.";
  if (!form.projectId && isRequired("projectId", before)) errors.projectId = "Choose a project.";
  if (isBlankHtml(form.description)) {
    if (isRequired("description", before)) errors.description = "Describe what has to be done.";
  } else if (form.description.length > MAX_DESCRIPTION) errors.description = tooLong(form.description);
  if (!form.start && isRequired("start", before)) errors.start = "Choose a start date.";
  if (!form.due && isRequired("due", before)) errors.due = "Choose a due date.";
  if (form.start && form.due && form.due < form.start) errors.due = "The due date is before the start date.";
  const hours = Number(form.estimatedHours);
  if (!(hours > 0) && (form.estimatedHours || isRequired("estimatedHours", before))) errors.estimatedHours = "Enter the hours you expect it to take.";
  else if (hours > 999999) errors.estimatedHours = "Enter a smaller number.";
  for (const field of form.fields) {
    const problem = fieldError(field);
    if (problem) errors[field.id] = problem;
  }
  return errors;
}

/** Reports take the first person as the one responsible; 0 means nobody. */
const people = (form: TaskForm) => {
  const ids = form.assigneeIds.map(Number);
  return { assigneeId: ids[0] ?? 0, selectedAssigneeIds: ids };
};

export function toCreateRequest(form: TaskForm): CreateProjectTaskRequest {
  return {
    title: form.title.trim(),
    projectId: Number(form.projectId),
    description: form.description,
    status: form.status,
    priority: form.priority,
    startDate: form.start ?? undefined,
    dueDate: form.due ?? undefined,
    estimatedHours: Number(form.estimatedHours),
    ...people(form),
    subtasks: tidyChecklist(form.checklist),
    customFields: form.fields,
    tags: form.tags,
  };
}

/** Only what was changed, so work someone else did on the task in the meantime stays. */
export function toUpdateRequest(form: TaskForm, before: TaskForm, actorUserId: number): UpdateProjectTaskRequest {
  const next = toCreateRequest(form);
  const changed = (...keys: Array<keyof TaskForm>) => keys.some((key) => JSON.stringify(form[key]) !== JSON.stringify(before[key]));
  return {
    actorUserId,
    ...(changed("title") ? { title: next.title } : {}),
    ...(changed("projectId") ? { projectId: next.projectId } : {}),
    ...(changed("description") ? { description: next.description } : {}),
    ...(changed("status") ? { status: next.status } : {}),
    ...(changed("priority") ? { priority: next.priority } : {}),
    ...(changed("start") ? { startDate: next.startDate } : {}),
    ...(changed("due") ? { dueDate: next.dueDate } : {}),
    ...(changed("estimatedHours") ? { estimatedHours: next.estimatedHours } : {}),
    ...(changed("assigneeIds") ? people(form) : {}),
    ...(changed("checklist") ? { subtasks: next.subtasks } : {}),
    ...(changed("fields") ? { customFields: next.customFields } : {}),
    ...(changed("tags") ? { tags: next.tags } : {}),
  };
}
