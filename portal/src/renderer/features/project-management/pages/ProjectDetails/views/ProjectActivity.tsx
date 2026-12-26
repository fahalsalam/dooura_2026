import { useMemo, useState } from "react";
import { format, isToday, isYesterday } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Message, errorText } from "@/components/page/Page";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { describeHistory } from "@/lib/taskHistory";
import { useProjectLogsQuery } from "../../../api/hooks";
import type { ProjectLogEntry } from "../../../api/projectManagementApi";
import { useProject } from "../../ProjectDetails";

const PAGE = 100;
const KINDS: Record<string, string> = { status: "Status changes", timer: "Timers", comment: "Comments", meeting: "Meetings", other: "Other changes" };

function kindOf(eventType: string) {
  if (/^timer/i.test(eventType)) return "timer";
  if (/^comment/i.test(eventType)) return "comment";
  if (/^meeting/i.test(eventType)) return "meeting";
  return /^(moved|completed|status)/i.test(eventType) ? "status" : "other";
}

const describe = (entry: ProjectLogEntry) => describeHistory({ EventType: entry.eventType, Title: entry.title, Summary: entry.summary });
const dayText = (date: Date) => (isToday(date) ? "Today" : isYesterday(date) ? "Yesterday" : format(date, "EEEE, d MMM yyyy"));

export default function ProjectActivity() {
  const { project, openTask } = useProject();
  const query = useProjectLogsQuery(project.id);
  const [params, setFilters] = useUrlFilters();
  const [limit, setLimit] = useState(PAGE);
  const search = params.get("q") ?? "";
  const kind = params.get("type") ?? "";
  const person = params.get("person") ?? "";

  const entries = useMemo(() => query.data ?? [], [query.data]);
  const people = useMemo(() => Array.from(new Set(entries.map((entry) => entry.actorName))).sort((a, b) => a.localeCompare(b)), [entries]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter(
      (entry) =>
        (!kind || kindOf(entry.eventType) === kind) &&
        (!person || entry.actorName === person) &&
        (!q || `${describe(entry)} ${entry.taskTitle ?? ""} ${entry.actorName}`.toLowerCase().includes(q))
    );
  }, [entries, search, kind, person]);

  const days: Array<{ day: string; items: ProjectLogEntry[] }> = [];
  for (const entry of shown.slice(0, limit)) {
    const day = dayText(entry.occurredAt);
    if (days[days.length - 1]?.day !== day) days.push({ day, items: [] });
    days[days.length - 1].items.push(entry);
  }

  if (query.isLoading) return <Skeleton className="h-96 w-full rounded-lg" />;
  if (query.error || entries.length === 0) {
    return (
      <div className="rounded-lg border bg-card">
        {query.error ? (
          <Message title="Activity could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        ) : (
          <Message title="No activity yet" description="Changes to the project's tasks are listed here." />
        )}
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <Input
          type="search"
          aria-label="Filter activity"
          placeholder="Filter by task, person or change"
          value={search}
          onChange={(event) => setFilters({ q: event.target.value })}
          className="col-span-2 shadow-none sm:w-72"
        />
        <Select value={kind || "all"} onValueChange={(value) => setFilters({ type: value === "all" ? null : value })}>
          <SelectTrigger className="shadow-none sm:w-44" aria-label="Type"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All activity</SelectItem>
            {Object.entries(KINDS).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={person || "all"} onValueChange={(value) => setFilters({ person: value === "all" ? null : value })}>
          <SelectTrigger className="shadow-none sm:w-44" aria-label="Person"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Everyone</SelectItem>
            {people.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" className="col-span-2 shadow-none sm:ml-auto" disabled={query.isFetching} onClick={() => void query.refetch()}>
          {query.isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-lg border bg-card">
          <Message title="Nothing matches these filters" action={{ label: "Clear filters", onClick: () => setFilters({ q: null, type: null, person: null }) }} />
        </div>
      ) : (
        days.map(({ day, items }) => (
          <section key={day} aria-label={day}>
            <h2 className="mb-2 text-sm font-semibold">{day}</h2>
            <ol className="divide-y rounded-lg border bg-card text-sm">
              {items.map((entry) => (
                <li key={entry.id} className="flex flex-col gap-0.5 px-[18px] py-3 sm:flex-row sm:gap-4">
                  <span className="shrink-0 tabular-nums text-muted-foreground sm:w-20">{format(entry.occurredAt, "h:mm aaa")}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words">{describe(entry)}</span>
                    {entry.taskId != null && entry.taskTitle && (
                      <button
                        type="button"
                        onClick={() => openTask(entry.taskId!)}
                        className="max-w-full truncate rounded-sm text-left text-muted-foreground hover:text-brand-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {entry.taskTitle}
                      </button>
                    )}
                  </span>
                  <span className="shrink-0 text-muted-foreground">{entry.actorName}</span>
                </li>
              ))}
            </ol>
          </section>
        ))
      )}
      {shown.length > limit && <Button variant="outline" className="self-start" onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, shown.length - limit)} more</Button>}
    </>
  );
}
