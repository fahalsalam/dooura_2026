import type { SyntheticEvent } from "react";
import { useDraggable } from "@dnd-kit/core";
import { DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger } from "@/components/ui/dropdown-menu";
import { Dot } from "@/components/page/Page";
import { RowMenu } from "@/components/page/RowMenu";
import type { BoardList } from "@/lib/board";
import { cn } from "@/lib/utils";
import { dueLabel } from "@/services/companyTasks";
import type { BoardTask } from "./useBoard";

export interface CardActions {
  targets: BoardList[];
  onOpen: (task: BoardTask) => void;
  onMove: (task: BoardTask, listId: string) => void;
  /** Absent when the person may not change tasks. */
  onEdit?: (task: BoardTask) => void;
  onDelete?: (task: BoardTask) => void;
}

const PRIORITY_NOTE: Partial<Record<BoardTask["priority"], string>> = { urgent: "Urgent", high: "High" };
/** "Due today", "Due 22 Dec, overdue", "No due date". */
const dueText = (task: BoardTask) => {
  const label = dueLabel(task);
  return task.dueDate ? `Due ${/^To/.test(label) ? label.toLowerCase() : label}` : label;
};
const stop = (event: SyntheticEvent) => event.stopPropagation();

function CardText({ task, onOpen }: { task: BoardTask; onOpen?: () => void }) {
  const [first, ...others] = task.people;
  const subtasks = task.subtasks ?? [];
  const note = PRIORITY_NOTE[task.priority];
  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          stop(event);
          onOpen?.();
        }}
        className="line-clamp-3 rounded-sm pr-6 text-left text-sm font-medium leading-5 [overflow-wrap:anywhere] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {task.title}
      </button>
      <dl className="flex flex-wrap gap-x-3 text-[13px] leading-5 text-muted-foreground [&_dt]:sr-only">
        <div>
          <dt>Due date</dt>
          <dd className={cn(task.overdue && "text-destructive")}>{dueText(task)}</dd>
        </div>
        {note && (
          <div>
            <dt>Priority</dt>
            <dd className="font-medium text-foreground">{note}</dd>
          </div>
        )}
        {subtasks.length > 0 && (
          <div>
            <dt>Subtasks</dt>
            <dd>
              {subtasks.filter((subtask) => subtask.status === "completed").length} of {subtasks.length} done
            </dd>
          </div>
        )}
        {task.peopleKnown && (
          <div className="w-full truncate" title={task.people.map((person) => person.name).join(", ") || undefined}>
            <dt>Assignee</dt>
            <dd className="truncate">
              {first ? first.name : "Unassigned"}
              {others.length > 0 && ` +${others.length}`}
            </dd>
          </div>
        )}
      </dl>
    </>
  );
}

const cardClass = "relative flex flex-col gap-1 rounded-md border bg-card px-3 py-2.5";

/** The card that follows the pointer. */
export function DraggedCard({ task }: { task: BoardTask }) {
  return (
    <div className={cn(cardClass, "cursor-grabbing border-brand shadow-lg")}>
      <CardText task={task} />
    </div>
  );
}

export function BoardCard({ task, listId, actions }: { task: BoardTask; listId: string; actions: CardActions }) {
  // Dragging is a shortcut: "Move to" in the menu does the same from the keyboard.
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: task.key });
  const { targets, onOpen, onMove, onEdit, onDelete } = actions;

  return (
    <li
      ref={setNodeRef}
      {...listeners}
      onClick={() => onOpen(task)}
      className={cn(cardClass, "group/card cursor-pointer select-none hover:border-foreground/25", isDragging && "opacity-40")}
    >
      <CardText task={task} onOpen={() => onOpen(task)} />
      {/* The menu must not start a drag or open the task. */}
      <span
        onMouseDown={stop}
        onTouchStart={stop}
        onClick={stop}
        className="absolute right-1 top-1 md:opacity-0 md:focus-within:opacity-100 md:group-hover/card:opacity-100 md:has-[[data-state=open]]:opacity-100"
      >
        <RowMenu label={task.title}>
          <DropdownMenuItem onSelect={() => onOpen(task)}>Open task</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Move to</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {targets.map((list) => (
                <DropdownMenuItem key={list.id} disabled={list.id === listId} onSelect={() => onMove(task, list.id)}>
                  <Dot className={list.dot} />
                  {list.title}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          {onEdit && <DropdownMenuItem onSelect={() => onEdit(task)}>Edit</DropdownMenuItem>}
          {onDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => onDelete(task)}>
                Delete
              </DropdownMenuItem>
            </>
          )}
        </RowMenu>
      </span>
    </li>
  );
}
