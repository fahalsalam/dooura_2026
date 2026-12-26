import { useEffect, useMemo, useRef, useState } from "react";
import { addDays, addMonths, differenceInCalendarDays, format, max, min, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LegendItem, Message, errorText } from "@/components/page/Page";
import { listForStatus } from "@/lib/board";
import { cn } from "@/lib/utils";
import { useProject } from "../../ProjectDetails";

const PAGE = 50;

/** Tasks from start to due date. */
export default function ProjectTimeline() {
  const { board, openTask } = useProject();
  const { tasks, lists } = board;
  const [limit, setLimit] = useState(PAGE);
  const scroller = useRef<HTMLDivElement>(null);
  const today = startOfDay(new Date());

  const rows = useMemo(
    () =>
      tasks
        .filter((task) => task.dueDate)
        .map((task) => {
          const end = startOfDay(task.dueDate!);
          const start = startOfDay(task.source.dueDate.start);
          return { task, end, start: start > end ? end : start };
        })
        .sort((a, b) => a.start.getTime() - b.start.getTime() || a.end.getTime() - b.end.getTime()),
    [tasks]
  );
  const undated = tasks.length - rows.length;

  const from = rows.length ? addDays(min([today, ...rows.map((row) => row.start)]), -2) : today;
  const to = rows.length ? addDays(max([today, ...rows.map((row) => row.end)]), 3) : today;
  const days = differenceInCalendarDays(to, from) + 1;
  // A month fits the screen; long projects get narrower days, and scroll.
  const dayWidth = Math.min(32, Math.max(4, Math.round(1000 / days)));
  const x = (date: Date) => differenceInCalendarDays(date, from) * dayWidth;
  const width = days * dayWidth;

  const months: Date[] = [];
  for (let month = startOfMonth(from); month <= to; month = addMonths(month, 1)) months.push(month < from ? from : month);
  const weeks: Date[] = [];
  if (dayWidth >= 6) for (let week = addDays(startOfWeek(from, { weekStartsOn: 1 }), 7); week <= to; week = addDays(week, 7)) weeks.push(week);

  const todayX = x(today);
  const ready = rows.length > 0 && !board.isLoading;
  useEffect(() => {
    if (ready && scroller.current) scroller.current.scrollLeft = Math.max(0, todayX - 200);
    // Only when the chart first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (board.isLoading) return <Skeleton className="h-96 w-full rounded-lg" />;
  if (board.error || rows.length === 0) {
    return (
      <div className="rounded-lg border bg-card">
        {board.error ? (
          <Message title="The timeline could not be loaded" description={errorText(board.error)} action={{ label: "Try again", onClick: board.retry }} />
        ) : (
          <Message title="Nothing to show yet" description="Tasks with a due date appear on the timeline." />
        )}
      </div>
    );
  }

  const listOf = (rawStatus?: string) => lists.find((list) => list.id === listForStatus(lists, rawStatus));
  const used = lists.filter((list) => rows.some((row) => listOf(row.task.rawStatus)?.id === list.id));

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {used.map((list) => <LegendItem key={list.id} className={list.dot}>{list.title}</LegendItem>)}
        {undated > 0 && <span className="text-sm text-muted-foreground sm:ml-auto">{undated} {undated === 1 ? "task has" : "tasks have"} no due date</span>}
      </div>
      <div ref={scroller} className="max-h-[70vh] overflow-auto rounded-lg border bg-card text-sm">
        <div className="relative" style={{ width: `calc(var(--names) + ${width}px)`, minWidth: "100%", ["--names" as string]: "clamp(140px, 24vw, 280px)" }}>
          <div className="sticky top-0 z-20 flex h-12 border-b bg-card">
            <div className="sticky left-0 z-10 flex w-[var(--names)] shrink-0 items-end border-r bg-card px-[18px] pb-1.5 text-muted-foreground">Task</div>
            <div aria-hidden className="relative" style={{ width }}>
              {months.map((month, index) => {
                const room = (index + 1 < months.length ? x(months[index + 1]) : width) - x(month);
                return (
                  room >= 64 && (
                    <span key={month.getTime()} className="absolute top-1.5 text-[13px] font-medium" style={{ left: x(month), width: room }}>
                      {/* Stays in view while its month is. */}
                      <span className="sticky left-[var(--names)] inline-block whitespace-nowrap px-1">{format(month, "MMM yyyy")}</span>
                    </span>
                  )
                );
              })}
              {weeks.map((week) => <span key={week.getTime()} className="absolute bottom-1 pl-1 text-xs text-muted-foreground" style={{ left: x(week) }}>{format(week, "d")}</span>)}
            </div>
          </div>
          <div aria-hidden className="pointer-events-none absolute bottom-0 top-12" style={{ left: "var(--names)", width }}>
            {(weeks.length ? weeks : months).map((date) => <span key={date.getTime()} className="absolute inset-y-0 border-l" style={{ left: x(date) }} />)}
            <span className="absolute inset-y-0 z-[1] w-0.5 bg-foreground/60" style={{ left: todayX + dayWidth / 2 }} />
          </div>
          <ul>
            {rows.slice(0, limit).map(({ task, start, end }) => {
              const list = listOf(task.rawStatus);
              const label = `${format(start, "d MMM")} to ${format(end, "d MMM yyyy")}, ${list?.title ?? ""}${task.overdue ? ", overdue" : ""}`;
              return (
                <li key={task.key} className="flex h-10 border-b last:border-b-0">
                  <div className="sticky left-0 z-10 flex w-[var(--names)] shrink-0 items-center border-r bg-card px-[18px]">
                    <button
                      type="button"
                      title={task.title}
                      onClick={() => openTask(task.key)}
                      className={cn("truncate rounded-sm text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", task.overdue && "text-destructive")}
                    >
                      {task.title}
                      <span className="sr-only">, {label}</span>
                    </button>
                  </div>
                  <div className="relative" style={{ width }}>
                    <div
                      title={`${task.title}\n${label}`}
                      onClick={() => openTask(task.key)}
                      className={cn("absolute top-3 h-4 cursor-pointer rounded-[4px] hover:brightness-110", list?.dot)}
                      style={{ left: x(start) + 1, width: x(end) - x(start) + dayWidth - 2 }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {rows.length > limit && (
        <Button variant="outline" className="self-start" onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, rows.length - limit)} more</Button>
      )}
    </>
  );
}
