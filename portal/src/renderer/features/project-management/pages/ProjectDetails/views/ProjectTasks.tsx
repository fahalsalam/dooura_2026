import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, RowLink, useTableDensity } from "@/components/page/DataTable";
import { Dot, Message, errorText } from "@/components/page/Page";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { listForStatus } from "@/lib/board";
import { isClosedStatus, normalizeTaskStatus } from "@/lib/taskStatus";
import { cn } from "@/lib/utils";
import type { BoardTask } from "@/pages/Board/useBoard";
import { dueLabel } from "@/services/companyTasks";
import { useProject } from "../../ProjectDetails";

const PRIORITY_RANK = { urgent: 3, high: 2, medium: 1, low: 0 };
/** Finished tasks sort after every open one. */
const CLOSED_OFFSET = 1e14;

export default function ProjectTasks() {
  const { board, openTask } = useProject();
  const { tasks, lists } = board;
  const [params, setFilters] = useUrlFilters();
  const density = useTableDensity();
  const search = params.get("q") ?? "";
  const status = lists.some((list) => list.id === params.get("status")) ? params.get("status")! : "";

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter(
      (task) =>
        (!status || listForStatus(lists, task.rawStatus) === status) &&
        (!q || task.title.toLowerCase().includes(q) || task.key === q.replace(/^#/, "") || task.people.some((person) => person.name.toLowerCase().includes(q)))
    );
  }, [tasks, lists, search, status]);

  const columns = useMemo<ColumnDef<BoardTask>[]>(
    () => [
      {
        id: "title",
        accessorFn: (task) => task.title.toLowerCase(),
        header: "Task",
        meta: { className: "max-w-0 w-[42%]" },
        cell: ({ row: { original: task } }) => <RowLink note={`#${task.key}`} onClick={() => openTask(task.key)}>{task.title}</RowLink>,
      },
      {
        id: "assignee",
        accessorFn: (task) => task.people[0]?.name,
        sortUndefined: "last",
        header: "Assignee",
        meta: { className: "max-w-0 w-[20%] truncate" },
        cell: ({ row: { original: { people } } }) =>
          people.length === 0 ? (
            <span className="text-muted-foreground">Unassigned</span>
          ) : (
            <span title={people.map((person) => person.name).join(", ")}>
              {people[0].name}
              {people.length > 1 && <span className="text-muted-foreground"> +{people.length - 1}</span>}
            </span>
          ),
      },
      {
        id: "status",
        accessorFn: (task) => lists.findIndex((list) => list.id === listForStatus(lists, task.rawStatus)),
        header: "Status",
        cell: ({ row }) => {
          const list = lists.find((item) => item.id === listForStatus(lists, row.original.rawStatus));
          return list && <span className="flex items-center gap-2 whitespace-nowrap"><Dot className={list.dot} />{list.title}</span>;
        },
      },
      {
        id: "priority",
        accessorFn: (task) => PRIORITY_RANK[task.priority],
        header: "Priority",
        meta: { className: "capitalize" },
        cell: ({ row }) => row.original.priority,
      },
      {
        id: "due",
        accessorFn: (task) => (task.dueDate ? task.dueDate.getTime() + (isClosedStatus(normalizeTaskStatus(task.rawStatus)) ? CLOSED_OFFSET : 0) : undefined),
        sortUndefined: "last",
        header: "Due",
        meta: { className: "whitespace-nowrap" },
        cell: ({ row: { original: task } }) => (task.dueDate ? <span className={cn(task.overdue && "text-destructive")}>{dueLabel(task)}</span> : "–"),
      },
    ],
    // openTask only wraps navigate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lists]
  );

  if (board.isLoading) return <Skeleton className="h-96 w-full rounded-lg" />;
  if (board.error || tasks.length === 0) {
    return (
      <div className="rounded-lg border bg-card">
        {board.error ? (
          <Message title="Tasks could not be loaded" description={errorText(board.error)} action={{ label: "Try again", onClick: board.retry }} />
        ) : (
          <Message title="No tasks yet" description="Tasks added to this project are listed here." />
        )}
      </div>
    );
  }
  return (
    <>
      <div className="flex min-h-9 flex-wrap items-center gap-2">
        <Input
          type="search"
          aria-label="Filter tasks"
          placeholder="Filter by name, ID or person"
          value={search}
          onChange={(event) => setFilters({ q: event.target.value })}
          className="w-full shadow-none sm:w-64"
        />
        <Select value={status || "all"} onValueChange={(value) => setFilters({ status: value === "all" ? null : value })}>
          <SelectTrigger className="w-44 shadow-none" aria-label="Status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {lists.map((list) => <SelectItem key={list.id} value={list.id}>{list.title}</SelectItem>)}
          </SelectContent>
        </Select>
        <span className="ml-auto text-sm text-muted-foreground">{shown.length} {shown.length === 1 ? "task" : "tasks"}</span>
        <Button variant="outline" className="hidden shadow-none sm:inline-flex" onClick={density.toggle}>{density.label}</Button>
      </div>
      {shown.length === 0 ? (
        <div className="rounded-lg border bg-card">
          <Message title="No tasks match these filters" action={{ label: "Clear filters", onClick: () => setFilters({ q: null, status: null }) }} />
        </div>
      ) : (
        <DataTable
          label="Project tasks"
          columns={columns}
          data={shown}
          getRowId={(task) => task.key}
          initialSorting={[{ id: "due", desc: false }]}
          onRowClick={(task) => openTask(task.key)}
          compact={density.compact}
          minWidth={760}
        />
      )}
    </>
  );
}
