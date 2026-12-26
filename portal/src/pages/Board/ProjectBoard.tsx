import { useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Message, errorText } from "@/components/page/Page";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { listForStatus, moveTargets } from "@/lib/board";
import type { ProjectSummary } from "@/renderer/features/project-management/pages/types";
import { TaskDialog } from "@/renderer/features/task/pages/task-form/TaskDialog";
import { projectTaskApi } from "@/services/project-task-service";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";
import { DraggedCard, type CardActions } from "./BoardCard";
import { BoardColumn } from "./BoardColumn";
import type { Board, BoardTask } from "./useBoard";

/** Filters and lists of one project: the Board page, and the Board tab of a project. */
export function ProjectBoard({
  project,
  board,
  canEdit,
  picker,
  actions: extra,
}: {
  project: ProjectSummary;
  board: Board;
  canEdit: boolean;
  /** Shown before the filters. */
  picker?: ReactNode;
  /** Shown after the filters. */
  actions?: ReactNode;
}) {
  const isAdmin = useAppSelector(selectIsAdmin);
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setFilters] = useUrlFilters();
  const { tasks, lists } = board;

  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<BoardTask | null>(null);
  const [deleting, setDeleting] = useState(false);

  const search = params.get("q") ?? "";
  const assignee = params.get("assignee") ?? "";
  const tag = params.get("tag") ?? "";
  const people = useMemo(
    () =>
      Array.from(new Map(tasks.flatMap((task) => task.people).map((person) => [person.id, person.name] as const))).sort((a, b) =>
        a[1].localeCompare(b[1])
      ),
    [tasks]
  );
  const tags = useMemo(() => Array.from(new Set(tasks.flatMap((task) => task.labels ?? []))).sort((a, b) => a.localeCompare(b)), [tasks]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter(
      (task) =>
        (!assignee || task.people.some((person) => person.id === assignee)) &&
        (!tag || task.labels?.includes(tag)) &&
        (!q || task.title.toLowerCase().includes(q) || task.key === q.replace(/^#/, ""))
    );
  }, [tasks, search, assignee, tag]);
  const filtered = !!search || !!assignee || !!tag;
  const clearFilters = () => setFilters({ q: null, assignee: null, tag: null });

  // On touch screens a short press starts a drag, so a swipe still scrolls.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } })
  );
  const dragged = draggedKey ? tasks.find((task) => task.key === draggedKey) : undefined;

  const handleDragEnd = ({ over }: DragEndEvent) => {
    setDraggedKey(null);
    if (dragged && over && listForStatus(lists, dragged.rawStatus) !== over.id) void board.move(dragged, String(over.id));
  };

  const targets = moveTargets(lists);
  const actions: CardActions = {
    targets,
    onOpen: (task) =>
      navigate(`${isAdmin ? "/app/task-management" : "/app/tasks"}/${task.key}`, {
        state: { projectId: project.id, from: location.pathname + location.search },
      }),
    onMove: async (task, listId) => {
      if (await board.move(task, listId)) toast.success(`Moved to ${targets.find((list) => list.id === listId)?.title}`);
    },
    onEdit: canEdit ? (task) => setEditing(task.key) : undefined,
    // Deleting also erases time logs, so the API allows it for company admins only.
    onDelete: isAdmin ? setToDelete : undefined,
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await projectTaskApi.deleteTask(toDelete.key);
      toast.success("Task deleted");
      setToDelete(null);
      void board.refresh();
    } catch (error) {
      toast.error("Task could not be deleted", { description: errorText(error) });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        {picker}
        <Input
          type="search"
          aria-label="Filter tasks"
          placeholder="Filter by name or ID"
          value={search}
          onChange={(event) => setFilters({ q: event.target.value })}
          className="col-span-2 shadow-none sm:w-56"
        />
        {people.length > 1 && (
          <Select value={assignee || "all"} onValueChange={(value) => setFilters({ assignee: value === "all" ? null : value })}>
            <SelectTrigger className="shadow-none sm:w-44" aria-label="Assignee"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All assignees</SelectItem>
              {people.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {tags.length > 0 && (
          <Select value={tag || "all"} onValueChange={(value) => setFilters({ tag: value === "all" ? null : value })}>
            <SelectTrigger className="shadow-none sm:w-40" aria-label="Tag"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tags</SelectItem>
              {tags.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {filtered && <Button variant="ghost" onClick={clearFilters}>Clear filters</Button>}
        {extra}
      </div>

      {board.isLoading ? (
        <BoardSkeleton />
      ) : board.error ? (
        <div className="rounded-lg border bg-card">
          <Message title="The board could not be loaded" description={errorText(board.error)} action={{ label: "Try again", onClick: board.retry }} />
        </div>
      ) : filtered && shown.length === 0 ? (
        <div className="rounded-lg border bg-card">
          <Message title="No tasks match these filters" action={{ label: "Clear filters", onClick: clearFilters }} />
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={({ active }) => setDraggedKey(String(active.id))}
          onDragCancel={() => setDraggedKey(null)}
          onDragEnd={handleDragEnd}
        >
          <div
            role="group"
            aria-label={`${project.name} lists`}
            className="-mx-4 flex min-h-0 flex-1 gap-3 overflow-x-auto px-4 pb-4 max-sm:snap-x max-sm:scroll-px-4 md:-mx-6 md:px-6"
          >
            {lists.map((list) => (
              <BoardColumn
                key={`${project.id}-${list.id}`}
                list={list}
                tasks={shown.filter((task) => listForStatus(lists, task.rawStatus) === list.id)}
                actions={actions}
              />
            ))}
          </div>
          <DragOverlay dropAnimation={null}>{dragged && <DraggedCard task={dragged} />}</DragOverlay>
        </DndContext>
      )}

      {canEdit && (
        <TaskDialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)} taskId={editing ?? undefined} />
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && !deleting && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.title}?</AlertDialogTitle>
            <AlertDialogDescription>Its comments, time log and history are deleted too. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={deleting} onClick={() => void confirmDelete()}>
              {deleting ? "Deleting…" : "Delete task"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function BoardSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 gap-3 overflow-hidden pb-4" aria-label="Loading board">
      {[72, 48, 60, 36, 54].map((height, index) => (
        <Skeleton key={index} className="min-w-[232px] flex-1 rounded-lg" style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}
