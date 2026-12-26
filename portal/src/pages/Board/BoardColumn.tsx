import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { Button } from "@/components/ui/button";
import { Dot } from "@/components/page/Page";
import type { BoardList } from "@/lib/board";
import { cn } from "@/lib/utils";
import { BoardCard, type CardActions } from "./BoardCard";
import type { BoardTask } from "./useBoard";

const PAGE = 50;

export function BoardColumn({ list, tasks, actions }: { list: BoardList; tasks: BoardTask[]; actions: CardActions }) {
  const { setNodeRef, isOver } = useDroppable({ id: list.id });
  const [limit, setLimit] = useState(PAGE);

  return (
    <section
      ref={setNodeRef}
      aria-label={list.title}
      className={cn(
        "flex w-[82vw] max-w-[320px] shrink-0 snap-start flex-col rounded-lg bg-track sm:w-auto sm:min-w-[232px] sm:max-w-none sm:flex-1 sm:shrink-0 sm:basis-0",
        isOver && "ring-2 ring-inset ring-brand"
      )}
    >
      <h2 className="flex items-center gap-2 px-3 pb-2 pt-3 text-sm font-semibold">
        <Dot className={list.dot} />
        <span className="min-w-0 truncate" title={list.title}>{list.title}</span>
        <span className="font-normal tabular-nums text-muted-foreground">{tasks.length}</span>
      </h2>
      <div className="min-h-24 flex-1 overflow-y-auto px-2 pb-2">
        <ul className="flex flex-col gap-2">
          {tasks.slice(0, limit).map((task) => (
            <BoardCard key={task.key} task={task} listId={list.id} actions={actions} />
          ))}
        </ul>
        {tasks.length === 0 && <p className="px-1 py-2 text-sm text-muted-foreground">No tasks</p>}
        {tasks.length > limit && (
          <Button variant="ghost" className="mt-2 w-full" onClick={() => setLimit(limit + PAGE)}>
            Show {Math.min(PAGE, tasks.length - limit)} more
          </Button>
        )}
      </div>
    </section>
  );
}
