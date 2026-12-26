// Cells and formats shared by the reports.
import type { ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { format, isValid, parseISO } from "date-fns";
import { RowLink } from "@/components/page/DataTable";
import { Dot } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { PROJECT_STATUSES, PROJECT_STATUS_META, toProjectStatus } from "@/lib/projectStatus";
import { statusLabel } from "@/lib/taskHistory";
import { TASK_STATUSES, TASK_STATUS_META, normalizeTaskStatus } from "@/lib/taskStatus";
import { parseUtc } from "@/lib/utcDate";
import { cn } from "@/lib/utils";

export const hoursText = (hours: number) => formatDuration(hours * 3600);
export const plural = (count: number, one: string, many = `${one}s`) => (count === 1 ? one : many);
export const total = <T,>(rows: T[], get: (row: T) => number) => rows.reduce((sum, row) => sum + get(row), 0);
export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** A calendar date. Date-only values are read as local, so they never move by a day. */
export function dateText(value: string | null): string {
  const date = value ? parseISO(value) : null;
  return date && isValid(date) ? format(date, "d MMM yyyy") : "–";
}

/** Clock time of a UTC timestamp, in the viewer's time zone. */
export function timeText(value: string | null): string {
  const date = parseUtc(value);
  return date ? format(date, "h:mm aaa") : "–";
}

export function Meter({ share, tone = "bg-brand", className }: { share: number; tone?: string; className?: string }) {
  return (
    <span aria-hidden className={cn("block h-1.5 min-w-10 overflow-hidden rounded-full bg-track", className)}>
      <span className={cn("block h-full rounded-full", tone)} style={{ width: `${Math.min(100, Math.max(0, share))}%` }} />
    </span>
  );
}

export function TaskStatusText({ raw }: { raw: string }) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <Dot className={TASK_STATUS_META[normalizeTaskStatus(raw)].dot} />
      {statusLabel(raw)}
    </span>
  );
}

const PRIORITIES = ["low", "medium", "high", "urgent"];

type Align = "left" | "right";
const right = "whitespace-nowrap text-right tabular-nums";

/** The first column. With `onOpen` the name opens the row's details. */
export function nameColumn<T>(header: string, get: (row: T) => string, onOpen?: (row: T) => void, note?: (row: T) => string | null | undefined): ColumnDef<T> {
  return {
    id: "name",
    accessorFn: (row) => get(row).toLowerCase(),
    header,
    meta: { className: "max-w-0 w-[30%] pl-4" },
    cell: ({ row: { original: row } }) =>
      onOpen ? (
        <RowLink note={note?.(row) || undefined} onClick={() => onOpen(row)}>{get(row)}</RowLink>
      ) : (
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate font-medium" title={get(row)}>{get(row)}</span>
          {note?.(row) && <span className="shrink-0 text-[13px] text-muted-foreground">{note(row)}</span>}
        </span>
      ),
  };
}

export function textColumn<T>(id: string, header: string, get: (row: T) => string | null, className = "max-w-0 w-[16%] truncate"): ColumnDef<T> {
  return {
    id,
    accessorFn: (row) => get(row)?.toLowerCase() || undefined,
    sortUndefined: "last",
    header,
    meta: { className },
    cell: ({ row }) => {
      const text = get(row.original);
      return text ? <span title={text}>{text}</span> : "–";
    },
  };
}

export function numberColumn<T>(id: string, header: string, get: (row: T) => number, show: (value: number, row: T) => ReactNode = String): ColumnDef<T> {
  return {
    id,
    accessorFn: get,
    header,
    meta: { className: right },
    cell: ({ row }) => show(get(row.original), row.original),
  };
}

/** A number with a bar next to it. `share` is 0 to 100 (more is drawn as full). */
export function meterColumn<T>(
  id: string,
  header: string,
  get: (row: T) => number,
  show: (value: number, row: T) => ReactNode,
  share: (row: T) => number,
  tone?: (row: T) => string | undefined
): ColumnDef<T> {
  return {
    id,
    accessorFn: get,
    header,
    meta: { className: "w-[24%] min-w-44" },
    cell: ({ row: { original: row } }) => (
      <span className="flex items-center gap-2.5">
        <span className="w-20 shrink-0 whitespace-nowrap tabular-nums">{show(get(row), row)}</span>
        <Meter share={share(row)} tone={tone?.(row)} className="flex-1" />
      </span>
    ),
  };
}

export function dateColumn<T>(id: string, header: string, get: (row: T) => string | null, align: Align = "left"): ColumnDef<T> {
  return {
    id,
    accessorFn: (row) => get(row) ?? undefined,
    sortUndefined: "last",
    header,
    meta: { className: cn("whitespace-nowrap", align === "right" && "text-right") },
    cell: ({ row }) => dateText(get(row.original)),
  };
}

export function taskStatusColumn<T extends { status: string }>(): ColumnDef<T> {
  return {
    id: "status",
    accessorFn: (row) => TASK_STATUSES.indexOf(normalizeTaskStatus(row.status)),
    header: "Status",
    cell: ({ row }) => <TaskStatusText raw={row.original.status} />,
  };
}

export function projectStatusColumn<T extends { status: string }>(): ColumnDef<T> {
  return {
    id: "status",
    accessorFn: (row) => PROJECT_STATUSES.indexOf(toProjectStatus(row.status)),
    header: "Status",
    cell: ({ row }) => {
      const meta = PROJECT_STATUS_META[toProjectStatus(row.original.status)];
      return <span className="flex items-center gap-2 whitespace-nowrap"><Dot className={meta.dot} />{meta.label}</span>;
    },
  };
}

export function priorityColumn<T extends { priority: string }>(): ColumnDef<T> {
  return {
    id: "priority",
    accessorFn: (row) => PRIORITIES.indexOf(row.priority.toLowerCase()),
    header: "Priority",
    cell: ({ row }) => {
      const name = row.original.priority;
      return name === "—" ? "–" : name.charAt(0).toUpperCase() + name.slice(1);
    },
  };
}
