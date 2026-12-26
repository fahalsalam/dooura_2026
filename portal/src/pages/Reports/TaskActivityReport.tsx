import { useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "react-query";
import { useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { format, isSameDay, subDays } from "date-fns";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, RowLink, useTableDensity } from "@/components/page/DataTable";
import { DayRibbon, RibbonScale, dayAxis } from "@/components/page/DayRibbon";
import { Message, Page, PageHeader, errorText } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { localDayRangeToUtc, parseUtc } from "@/lib/utcDate";
import { cn } from "@/lib/utils";
import { SCREENSHOT_PAGE_SIZE, taskActivityApi, type TaskActivityRow, type UtcRange } from "@/services/taskActivity";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";
import { AgentScreenshotImage } from "./AgentScreenshotImage";

const DAY = "yyyy-MM-dd";
const daysAgo = (days: number) => format(subDays(new Date(), days), DAY);
const PERIODS = [
  { key: "today", label: "Today", from: 0, to: 0 },
  { key: "yesterday", label: "Yesterday", from: 1, to: 1 },
  { key: "7d", label: "Last 7 days", from: 6, to: 0 },
  { key: "30d", label: "Last 30 days", from: 29, to: 0 },
] as const;
const TIMELINE_LIMIT = 500;

const taskLabel = (row: TaskActivityRow) => (row.taskId ? row.taskName || `Task ${row.taskId}` : "No task running");
const personLabel = (row: TaskActivityRow) =>
  row.userName || (row.userId != null ? `User ${row.userId}` : row.windowsLogin || "Unknown login");
const personKey = (row: TaskActivityRow) => (row.userId != null ? `u:${row.userId}` : `l:${row.windowsLogin ?? ""}`);
const rowId = (row: TaskActivityRow) => `${row.taskId ?? ""}|${personKey(row)}`;

/** Time only for today; the date as well for anything older. */
function formatMoment(value: string | null): string {
  const date = parseUtc(value);
  if (!date) return "–";
  return format(date, isSameDay(date, new Date()) ? "h:mm aaa" : "d MMM, h:mm aaa");
}

export default function TaskActivityReport() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const density = useTableDensity();
  const [params, setParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const setParam = (changes: Record<string, string | null>) => {
    setSelectedId(null);
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key);
        return next;
      },
      { replace: true }
    );
  };

  const periodKey = params.get("period") ?? "today";
  const period = PERIODS.find((item) => item.key === periodKey);
  const custom = periodKey === "custom";
  const fromDate = custom ? params.get("from") ?? "" : daysAgo((period ?? PERIODS[0]).from);
  const toDate = custom ? params.get("to") ?? "" : daysAgo((period ?? PERIODS[0]).to);
  const person = params.get("person") ?? "";
  const onlyUntracked = params.get("untracked") === "1";

  // A cleared date input is an empty string; wait for a complete range.
  const range = useMemo(
    () => (fromDate && toDate && fromDate <= toDate ? localDayRangeToUtc(fromDate, toDate) : null),
    [fromDate, toDate]
  );
  const query = useQuery(
    ["report", "task-activity", range?.from, range?.to],
    () => taskActivityApi.list(range as UtcRange),
    { enabled: isAdmin && !!range, keepPreviousData: true, staleTime: 30 * 1000 }
  );
  const allRows = useMemo(() => query.data ?? [], [query.data]);

  const people = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of allRows) map.set(personKey(row), personLabel(row));
    return Array.from(map, ([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [allRows]);
  const rows = useMemo(
    () => allRows.filter((row) => (!person || personKey(row) === person) && (!onlyUntracked || !row.taskId)),
    [allRows, person, onlyUntracked]
  );

  const sum = (list: TaskActivityRow[]) => list.reduce((total, row) => total + row.activeSeconds, 0);
  const onTask = sum(rows.filter((row) => row.taskId));
  const offTask = sum(rows) - onTask;
  const share = onTask + offTask > 0 ? Math.round((onTask / (onTask + offTask)) * 100) : 0;
  const longest = Math.max(1, ...rows.map((row) => row.activeSeconds));
  const selected = selectedId ? rows.find((row) => rowId(row) === selectedId) : undefined;

  const columns = useMemo<ColumnDef<TaskActivityRow>[]>(
    () => [
      {
        id: "task",
        accessorFn: (row) => taskLabel(row).toLowerCase(),
        header: "Task",
        meta: { className: "max-w-0 w-[34%] pl-4" },
        cell: ({ row }) => (
          <RowLink note={row.original.taskId ? `#${row.original.taskId}` : undefined} onClick={() => setSelectedId(row.id)}>
            {taskLabel(row.original)}
          </RowLink>
        ),
      },
      {
        id: "person",
        accessorFn: personLabel,
        header: "Employee",
        meta: { className: "max-w-0 w-[18%] truncate" },
        cell: ({ row: { original: row } }) => (
          <>
            {personLabel(row)}
            {row.userId == null && <span className="text-muted-foreground">, login not linked</span>}
          </>
        ),
      },
      {
        accessorKey: "activeSeconds",
        header: "Active time",
        meta: { className: "w-[22%]" },
        cell: ({ row: { original: row } }) => (
          <span className="flex items-center gap-2.5">
            <span className="w-14 shrink-0">{formatDuration(row.activeSeconds)}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-track">
              <span
                className={cn("block h-full rounded-full", row.taskId ? "bg-brand" : "bg-warning")}
                style={{ width: `${(row.activeSeconds / longest) * 100}%` }}
              />
            </span>
          </span>
        ),
      },
      { accessorKey: "screenshotCount", header: "Screenshots", meta: { className: "text-right" } },
      {
        id: "last",
        accessorFn: (row) => parseUtc(row.lastAt)?.getTime(),
        sortUndefined: "last",
        header: "Last activity",
        meta: { className: "whitespace-nowrap pr-4 text-right" },
        cell: ({ row }) => formatMoment(row.original.lastAt),
      },
    ],
    [longest]
  );

  if (!isAdmin) {
    return (
      <Page>
        <Message title="Only a company admin can open Task activity" description="Ask your admin if you need these figures." />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader title="Task activity" description="Active time recorded on employee PCs, without idle time" />

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={custom ? "custom" : (period ?? PERIODS[0]).key}
          onValueChange={(value) => setParam({ period: value, from: value === "custom" ? fromDate : null, to: value === "custom" ? toDate : null })}
        >
          <SelectTrigger className="w-full shadow-none sm:w-40" aria-label="Period"><SelectValue /></SelectTrigger>
          <SelectContent>
            {PERIODS.map((item) => <SelectItem key={item.key} value={item.key}>{item.label}</SelectItem>)}
            <SelectItem value="custom">Choose dates</SelectItem>
          </SelectContent>
        </Select>
        {custom && (
          <>
            <Input type="date" aria-label="From" value={fromDate} max={toDate || undefined} onChange={(event) => setParam({ from: event.target.value })} className="w-40 shadow-none" />
            <Input type="date" aria-label="To" value={toDate} min={fromDate || undefined} onChange={(event) => setParam({ to: event.target.value })} className="w-40 shadow-none" />
          </>
        )}
        <Select value={person || "all"} onValueChange={(value) => setParam({ person: value === "all" ? null : value })}>
          <SelectTrigger className="w-full shadow-none sm:w-52" aria-label="Employee"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All employees</SelectItem>
            {/* keep the current choice visible when the new period has no data for them */}
            {person && !people.some((item) => item.key === person) && <SelectItem value={person}>No activity in this period</SelectItem>}
            {people.map((item) => <SelectItem key={item.key} value={item.key}>{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <label className="flex h-9 items-center gap-2 px-1.5 text-sm">
          <Checkbox checked={onlyUntracked} onCheckedChange={(value) => setParam({ untracked: value === true ? "1" : null })} />
          Only time with no task
        </label>
        <Button variant="outline" className="ml-auto hidden shadow-none sm:inline-flex" onClick={density.toggle}>{density.label}</Button>
      </div>

      {!range ? (
        <div className="rounded-lg border bg-card"><Message title="Choose a start and an end date" /></div>
      ) : query.error ? (
        <div className="rounded-lg border bg-card">
          <Message title="Activity could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        </div>
      ) : query.isLoading ? (
        <>
          <Skeleton className="h-[86px] w-full rounded-lg" />
          <Skeleton className="h-80 w-full rounded-lg" />
        </>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border bg-card">
          {person || onlyUntracked ? (
            <Message title="No activity matches these filters" action={{ label: "Clear filters", onClick: () => setParam({ person: null, untracked: null }) }} />
          ) : (
            <Message title="No activity in this period" description="Activity appears here once the Dooura agent is running on an employee's PC." />
          )}
        </div>
      ) : (
        <>
          <section className="rounded-lg border bg-card px-[18px] py-4" aria-label="Split of active time">
            <div className="mb-2.5 flex flex-wrap items-baseline gap-x-7 gap-y-1 text-sm">
              <span><b className="text-xl font-semibold">{formatDuration(onTask)}</b><span className="ml-1.5 text-muted-foreground">on tasks</span></span>
              <span><b className="text-xl font-semibold">{formatDuration(offTask)}</b><span className="ml-1.5 text-muted-foreground">with no task running</span></span>
              <span className="text-muted-foreground sm:ml-auto">{share}% of active time is on a task</span>
            </div>
            <div aria-hidden className="flex h-3 gap-0.5">
              {onTask > 0 && <div className="min-w-[3px] rounded-[3px] bg-brand" style={{ flexGrow: onTask, flexBasis: 0 }} />}
              {offTask > 0 && <div className="min-w-[3px] rounded-[3px] bg-warning" style={{ flexGrow: offTask, flexBasis: 0 }} />}
            </div>
          </section>
          <DataTable
            label="Task activity"
            columns={columns}
            data={rows}
            getRowId={rowId}
            initialSorting={[{ id: "activeSeconds", desc: true }]}
            onRowClick={(row) => setSelectedId(rowId(row))}
            activeId={selectedId}
            compact={density.compact}
          />
        </>
      )}

      <Sheet open={!!selected} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent className="inset-y-0 bottom-0 right-0 top-0 w-full overflow-y-auto p-0 sm:max-w-[480px]">
          {selected && range && <ActivityPanel row={selected} range={range} day={fromDate === toDate ? new Date(`${fromDate}T00:00:00`) : null} />}
        </SheetContent>
      </Sheet>
    </Page>
  );
}

/** `day` is set when the period is a single day; only then does a day ribbon make sense. */
function ActivityPanel({ row, range, day }: { row: TaskActivityRow; range: UtcRange; day: Date | null }) {
  const key = ["report", "task-activity", range.from, range.to, row.taskId, personKey(row)];
  const detail = useQuery([...key, "detail"], () => taskActivityApi.detail(range, row));
  const shots = useInfiniteQuery(
    [...key, "screenshots"],
    ({ pageParam = 1 }) => taskActivityApi.screenshots(range, row, pageParam as number),
    {
      enabled: row.screenshotCount > 0,
      getNextPageParam: (last, pages) => (last.length === SCREENSHOT_PAGE_SIZE ? pages.length + 1 : undefined),
    }
  );
  const apps = detail.data?.apps ?? [];
  const timeline = useMemo(() => detail.data?.timeline ?? [], [detail.data]);
  const images = shots.data?.pages.flat() ?? [];
  const longest = Math.max(1, ...apps.map((app) => app.activeSeconds));

  const blocks = useMemo(
    () =>
      timeline.flatMap((block) => {
        const start = parseUtc(block.startAt);
        const end = parseUtc(block.endAt);
        return start && end
          ? [{ start, end, onTask: !!row.taskId, label: `${format(start, "h:mm aaa")} to ${format(end, "h:mm aaa")}, ${block.applicationName}` }]
          : [];
      }),
    [timeline, row.taskId]
  );
  const axis = useMemo(() => (day ? dayAxis(day, blocks) : null), [day, blocks]);

  return (
    <div className="flex flex-col gap-6 p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <SheetDescription>{personLabel(row)}</SheetDescription>
          <SheetTitle className="text-lg font-semibold leading-6">{taskLabel(row)}</SheetTitle>
        </div>
        <SheetClose asChild>
          <Button variant="ghost" size="icon" aria-label="Close details"><X /></Button>
        </SheetClose>
      </div>

      <section>
        <h3 className="text-sm font-semibold">{formatDuration(row.activeSeconds)} active</h3>
        <p className="mb-2.5 text-sm text-muted-foreground">{formatMoment(row.firstAt)} to {formatMoment(row.lastAt)}</p>
        {axis && (detail.isLoading ? <Skeleton className="h-10 w-full" /> : (
          <div className="space-y-1">
            <DayRibbon axis={axis} blocks={blocks} />
            <RibbonScale axis={axis} />
          </div>
        ))}
      </section>

      <Section title="Apps used">
        {detail.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : detail.error ? (
          <Note error>{errorText(detail.error)}</Note>
        ) : apps.length === 0 ? (
          <Note>No app activity recorded.</Note>
        ) : (
          <ul>
            {apps.map((app) => (
              <li key={app.applicationName} className="grid h-8 grid-cols-[150px_minmax(0,1fr)_64px] items-center gap-2.5 text-sm">
                <span className="truncate" title={app.applicationName}>{app.applicationName}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-track">
                  <span className={cn("block h-full rounded-full", row.taskId ? "bg-brand" : "bg-warning")} style={{ width: `${(app.activeSeconds / longest) * 100}%` }} />
                </span>
                <span className="text-right">{formatDuration(app.activeSeconds)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Screenshots" note={String(row.screenshotCount)}>
        {row.screenshotCount === 0 ? (
          <Note>No screenshots in this period.</Note>
        ) : shots.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : shots.error ? (
          <Note error>{errorText(shots.error)}</Note>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {images.map((shot) => (
                <figure key={shot.screenshotId} className="min-w-0">
                  {shot.hasImage ? (
                    <AgentScreenshotImage screenshotId={shot.screenshotId} alt={shot.windowCaption || "Screenshot"} caption={formatMoment(shot.takenAt)} />
                  ) : (
                    <div className="flex aspect-video items-center justify-center rounded-md border bg-muted px-2 text-center text-xs text-muted-foreground">Not uploaded yet</div>
                  )}
                  <figcaption className="mt-1 truncate text-xs text-muted-foreground" title={shot.windowCaption ?? undefined}>{formatMoment(shot.takenAt)}</figcaption>
                </figure>
              ))}
            </div>
            {shots.hasNextPage && (
              <Button variant="outline" className="mt-3 w-full shadow-none" disabled={shots.isFetchingNextPage} onClick={() => void shots.fetchNextPage()}>
                {shots.isFetchingNextPage ? "Loading…" : "Show more screenshots"}
              </Button>
            )}
          </>
        )}
      </Section>

      <Section title="Timeline">
        {detail.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : timeline.length === 0 ? (
          <Note>No work blocks recorded.</Note>
        ) : (
          <>
            <ul>
              {timeline.map((block, index) => (
                <li key={`${block.startAt}-${index}`} className="flex gap-3 border-b py-2 text-sm last:border-b-0">
                  <span className={cn("shrink-0 text-muted-foreground", day ? "w-20" : "w-32")}>{formatMoment(block.startAt)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{block.applicationName}</span>
                    {block.windowTitle && <span className="block truncate text-muted-foreground" title={block.windowTitle}>{block.windowTitle}</span>}
                  </span>
                  <span className="shrink-0">{formatDuration(block.activeSeconds)}</span>
                </li>
              ))}
            </ul>
            {timeline.length === TIMELINE_LIMIT && <Note>Showing the latest {TIMELINE_LIMIT} blocks. Choose fewer days to see earlier ones.</Note>}
          </>
        )}
      </Section>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold">{title} {note && <span className="font-normal text-muted-foreground">{note}</span>}</h3>
      {children}
    </section>
  );
}

function Note({ children, error }: { children: React.ReactNode; error?: boolean }) {
  return <p className={cn("py-2 text-sm", error ? "text-destructive" : "text-muted-foreground")}>{children}</p>;
}
