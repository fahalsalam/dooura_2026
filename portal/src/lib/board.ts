import { TASK_STATUSES, TASK_STATUS_META, normalizeTaskStatus } from "./taskStatus";
import type { AdminTaskStatus } from "@/types/adminTask";

export interface BoardList {
  /** Saved as the task's status when a card is dropped here. */
  id: string;
  title: string;
  dot: string;
}

interface StoredList {
  id: string;
  title: string;
}

const STANDARD_LISTS: StoredList[] = [
  { id: "to-do", title: "To-do" },
  { id: "in-progress", title: "In-progress" },
  { id: "on-review", title: "On-review" },
  { id: "re-work", title: "Re-work" },
  { id: "completed", title: "Completed" },
];

/** Every board has "In review" and "Rework"; older projects were saved without them, or with "Planned". */
function withStandardLists(stored: StoredList[] | undefined): StoredList[] {
  const kept = (stored ?? []).filter((list) => slug(list.id) !== "planned");
  if (kept.length === 0) return STANDARD_LISTS;
  const missing = STANDARD_LISTS.filter(({ id }) => (id === "on-review" || id === "re-work") && !kept.some((list) => slug(list.id) === id));
  const end = kept.findIndex((list) => slug(list.id) === "completed");
  return end < 0 ? [...kept, ...missing] : [...kept.slice(0, end), ...missing, ...kept.slice(end)];
}

const slug = (value?: string | null) =>
  String(value ?? "").trim().toLowerCase().replace(/[\s_]+/g, "-");
const letters = (value: string) => value.toLowerCase().replace(/[^a-z]/g, "");

/** The spelling the API stores for each status. */
const listIdOf = (status: AdminTaskStatus) => (status === "pending" ? "to-do" : status);

const statusList = (status: AdminTaskStatus): BoardList => ({
  id: listIdOf(status),
  title: TASK_STATUS_META[status].label,
  dot: TASK_STATUS_META[status].dot,
});

function toList({ id, title }: StoredList): BoardList {
  const status = normalizeTaskStatus(id);
  if (listIdOf(status) !== slug(id)) return { id, title, dot: "bg-neutral-mark" };
  // Keep a name the project chose; replace only the stock one ("On-review" becomes "In review").
  const stock = letters(title) === letters(id);
  return { id, title: stock ? TASK_STATUS_META[status].label : title, dot: TASK_STATUS_META[status].dot };
}

const findList = (lists: BoardList[], rawStatus?: string | null) =>
  lists.find((list) => slug(list.id) === slug(rawStatus)) ??
  lists.find((list) => slug(list.id) === listIdOf(normalizeTaskStatus(rawStatus)));

/**
 * The project's own lists, plus one for any status that has tasks but no list,
 * so a task on hold is never shown as "To do".
 */
export function boardLists(stored: StoredList[] | undefined, rawStatuses: Array<string | null | undefined>): BoardList[] {
  const lists = withStandardLists(stored).map(toList);
  const missing = new Set(rawStatuses.filter((raw) => !findList(lists, raw)).map((raw) => normalizeTaskStatus(raw)));
  const extras = TASK_STATUSES.filter((status) => missing.has(status));
  return [
    ...extras.filter((status) => status === "pending").map(statusList),
    ...lists,
    ...extras.filter((status) => status !== "pending").map(statusList),
  ];
}

export const listForStatus = (lists: BoardList[], rawStatus?: string | null) => findList(lists, rawStatus)?.id;

/** Everywhere a card can go: the lists on screen, then "On hold" and "Cancelled" when they have no list yet. */
export function moveTargets(lists: BoardList[]): BoardList[] {
  const extras = (["on-hold", "cancelled"] as const).map(statusList);
  return [...lists, ...extras.filter((extra) => !lists.some((list) => slug(list.id) === extra.id))];
}

/** Lists that stand for a status can be renamed and moved, but not removed. */
export const isStatusList = (id: string) => TASK_STATUSES.some((status) => listIdOf(status) === slug(id));

/** Id for a list someone adds. It is stored as the status of the tasks in it. */
export function newListId(title: string, taken: string[]): string {
  const base = slug(title).replace(/[^a-z0-9-]/g, "").replace(/^-+|-+$/g, "") || "list";
  const used = new Set([...taken.map(slug), ...TASK_STATUSES.map(listIdOf), "planned"]);
  let id = base;
  for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
  return id;
}
