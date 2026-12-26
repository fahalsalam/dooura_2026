import type { ReactNode } from "react";
import { useQuery } from "react-query";
import { Link, useNavigate } from "react-router-dom";
import { addDays, differenceInCalendarDays, format, formatDistanceToNowStrict, startOfDay } from "date-fns";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dot, Panel } from "@/components/page/Page";
import { RichText } from "@/components/page/RichText";
import { listForStatus } from "@/lib/board";
import { useCurrency } from "@/lib/currency";
import { fieldText, type FilledField } from "@/lib/customFields";
import { formatDuration } from "@/lib/formatDuration";
import { PROJECT_STATUS_META } from "@/lib/projectStatus";
import { isClosedStatus, normalizeTaskStatus } from "@/lib/taskStatus";
import { cn } from "@/lib/utils";
import type { BoardTask } from "@/pages/Board/useBoard";
import { dueLabel } from "@/services/companyTasks";
import { taskDetailsApi } from "@/services/task-details-service";
import { useProjectLogsQuery, useProjectTimeSummaryQuery } from "../../../api/hooks";
import { useProject } from "../../ProjectDetails";
import { ProjectNotes } from "../ProjectNotes";
import { runningNow } from "../runningNow";

const BODY = "px-[18px] pb-5 text-sm";
const LINK = "min-w-0 truncate rounded-sm text-left font-medium hover:text-brand-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Quiet({ children }: { children: ReactNode }) {
  return <p className={cn(BODY, "text-muted-foreground")}>{children}</p>;
}

function Failed({ what, retry }: { what: string; retry: () => void }) {
  return (
    <Quiet>
      {what} could not be loaded. <Button variant="link" className="h-auto p-0 text-sm" onClick={retry}>Try again</Button>
    </Quiet>
  );
}

function Bar({ share, className = "bg-brand" }: { share: number; className?: string }) {
  return (
    <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-track">
      <span className={cn("block h-full rounded-full", className)} style={{ width: `${Math.min(100, share * 100)}%` }} />
    </span>
  );
}

export default function ProjectOverview() {
  const { project, board, isAdmin } = useProject();
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-4">
        {/\S/.test(project.description.replace(/<[^>]*>|&nbsp;/g, "")) && (
          <Panel title="Description"><div className={BODY}><RichText html={project.description} /></div></Panel>
        )}
        {board.error ? (
          <Panel title="Tasks"><Failed what="Tasks" retry={board.retry} /></Panel>
        ) : board.isLoading ? (
          <Skeleton className="h-64 w-full rounded-lg" />
        ) : (
          <>
            <NeedsAttention />
            <Progress />
          </>
        )}
        <TimeSpent />
        <Modules />
        <Checklist />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <Details />
        {project.details?.sections.map((section) => {
          const rows = filledRows(section.fields);
          return rows.length > 0 && <Panel key={section.id} title={section.label}><Rows rows={rows} /></Panel>;
        })}
        <WorkingNow />
        <Meetings />
        <ProjectNotes projectId={project.id} isAdmin={isAdmin} />
      </div>
    </div>
  );
}

function NeedsAttention() {
  const { board, openTask } = useProject();
  const today = startOfDay(new Date());
  const soon = board.tasks.filter(
    (task) => task.dueDate && !isClosedStatus(normalizeTaskStatus(task.rawStatus)) && differenceInCalendarDays(task.dueDate, today) <= 7
  );
  const overdue = soon.filter((task) => task.overdue).length;
  const title = "Overdue or due this week";
  if (soon.length === 0) return <Panel title={title}><Quiet>Nothing is overdue or due in the next 7 days.</Quiet></Panel>;
  return (
    <Panel title={title} aside={<span className="text-sm text-muted-foreground">{overdue > 0 ? `${overdue} overdue` : "None overdue"}</span>}>
      <ul className="divide-y border-t text-sm">
        {soon.slice(0, 6).map((task) => <TaskLine key={task.key} task={task} onOpen={() => openTask(task.key)} />)}
      </ul>
      {soon.length > 6 && (
        <Link to="../list" relative="path" className="border-t px-[18px] py-3 text-sm text-brand-ink hover:underline">See {soon.length - 6} more in Tasks</Link>
      )}
    </Panel>
  );
}

function TaskLine({ task, onOpen }: { task: BoardTask; onOpen: () => void }) {
  const [first, ...others] = task.people;
  return (
    <li className="flex min-h-[46px] items-center gap-4 px-[18px] py-2">
      <button type="button" title={task.title} onClick={onOpen} className={cn(LINK, "flex-1")}>{task.title}</button>
      <span className="hidden w-40 truncate text-muted-foreground sm:block">{first ? `${first.name}${others.length ? ` +${others.length}` : ""}` : "Unassigned"}</span>
      <span className={cn("w-28 shrink-0 text-right", task.overdue && "text-destructive")}>{dueLabel(task)}</span>
    </li>
  );
}

function Progress() {
  const { board } = useProject();
  const navigate = useNavigate();
  const total = board.tasks.length;
  if (total === 0) return <Panel title="Progress"><Quiet>Progress appears here once the project has tasks.</Quiet></Panel>;
  const done = board.tasks.filter((task) => normalizeTaskStatus(task.rawStatus) === "completed").length;
  return (
    <Panel title="Progress" aside={<span className="text-sm text-muted-foreground">{Math.round((done / total) * 100)}% completed</span>}>
      <ul className={cn(BODY, "flex flex-col gap-3 pt-1")}>
        {board.lists.map((list) => {
          const count = board.tasks.filter((task) => listForStatus(board.lists, task.rawStatus) === list.id).length;
          return (
            <li key={list.id} className="grid grid-cols-[120px_minmax(0,1fr)_28px] items-center gap-3 sm:grid-cols-[150px_minmax(0,1fr)_36px]">
              <button type="button" onClick={() => navigate(`../list?status=${encodeURIComponent(list.id)}`, { relative: "path" })} className={cn(LINK, "flex items-center gap-2 font-normal")}>
                <Dot className={list.dot} />
                <span className="truncate">{list.title}</span>
              </button>
              <Bar share={count / total} />
              <span className="text-right tabular-nums">{count}</span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function TimeSpent() {
  const { project, openTask } = useProject();
  const query = useProjectTimeSummaryQuery(project.id);
  if (query.isLoading) return <Skeleton className="h-40 w-full rounded-lg" />;
  if (query.error) return <Panel title="Time spent"><Failed what="Time" retry={() => void query.refetch()} /></Panel>;
  const entries = query.data ?? [];
  const logged = entries.reduce((sum, entry) => sum + entry.loggedHours, 0);
  const estimated = entries.reduce((sum, entry) => sum + entry.estimatedHours, 0);
  const top = entries.filter((entry) => entry.loggedHours > 0).sort((a, b) => b.loggedHours - a.loggedHours).slice(0, 5);
  return (
    <Panel title="Time spent" aside={<span className="text-sm text-muted-foreground">From task timers</span>}>
      <div className={BODY}>
        <p>
          <span className="text-[22px] font-semibold leading-8 tabular-nums">{formatDuration(logged * 3600)}</span>
          <span className="ml-2 text-muted-foreground">
            {estimated > 0 ? `of ${Math.round(estimated * 10) / 10}h estimated for all tasks` : "No task has an estimate"}
          </span>
        </p>
        {estimated > 0 && (
          <div className="mt-2" role="img" aria-label={`${Math.round((logged / estimated) * 100)}% of the estimate used`}>
            <Bar share={logged / estimated} className={logged > estimated ? "bg-destructive" : "bg-brand"} />
          </div>
        )}
        {top.length > 0 && (
          <ul className="mt-4 flex flex-col gap-2.5">
            {top.map((entry) => (
              <li key={entry.taskId} className="flex items-center gap-4">
                <button type="button" title={entry.title} onClick={() => openTask(entry.taskId)} className={cn(LINK, "flex-1 font-normal")}>{entry.title}</button>
                <span className={cn("shrink-0 tabular-nums", entry.estimatedHours > 0 && entry.loggedHours > entry.estimatedHours && "text-destructive")}>
                  {formatDuration(entry.loggedHours * 3600)}
                  {entry.estimatedHours > 0 && ` of ${entry.estimatedHours}h`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}

function Details() {
  const { project, isAdmin } = useProject();
  const { format: money } = useCurrency();
  const status = PROJECT_STATUS_META[project.status];
  const day = (date?: Date | null) => (date ? format(date, "d MMM yyyy") : "Not set");
  const rows: Array<[string, ReactNode] | false> = [
    ["Status", <span key="status" className="flex items-center gap-2"><Dot className={status.dot} />{status.label}</span>],
    ["Priority", project.priority],
    !!project.owner && ["Client", project.owner],
    !!project.category && ["Category", project.category],
    ["Start", day(project.startDate)],
    ["Due", day(project.dueDate)],
    !!project.estimatedHours && ["Estimate", `${project.estimatedHours}h`],
    // What the client pays is for admins.
    isAdmin && !!project.estimatedCost && ["Cost estimate", money(project.estimatedCost)],
    !!project.tags?.length && ["Tags", project.tags.join(", ")],
    ["Created", day(project.createdAt)],
    ...filledRows(project.details?.fields ?? []),
  ];
  return <Panel title="Details"><Rows rows={rows.filter((row): row is [string, ReactNode] => !!row)} /></Panel>;
}

const filledRows = (fields: FilledField[]) =>
  fields.flatMap((field): Array<[string, string]> => {
    const value = fieldText(field);
    return value ? [[field.name, value]] : [];
  });

function Rows({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="grid grid-cols-[100px_minmax(0,1fr)] gap-3 px-[18px] pb-5 pt-1.5 text-sm [&_dd]:break-words [&_dt]:break-words [&_dt]:text-muted-foreground">
      {rows.map(([label, value], index) => (
        <div key={`${label}-${index}`} className="contents"><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

function Modules() {
  const modules = useProject().project.details?.modules ?? [];
  if (modules.length === 0) return null;
  return (
    <Panel title="Modules">
      <ul className={cn(BODY, "flex flex-col gap-3 pt-1.5")}>
        {modules.map((module) => (
          <li key={module.id} className="break-words">
            {module.title}
            {module.submodules.length > 0 && (
              <ul className="mt-1 flex flex-col gap-1 border-l pl-4 text-muted-foreground">
                {module.submodules.map((part) => <li key={part.id}>{part.title}</li>)}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Checklist() {
  const items = useProject().project.details?.checklist ?? [];
  if (items.length === 0) return null;
  return (
    <Panel title="Checklist" aside={<span className="text-sm text-muted-foreground">{items.filter((item) => item.completed).length} of {items.length} done</span>}>
      <ul className={cn(BODY, "flex flex-col gap-2 pt-1.5")}>
        {items.map((item) => (
          <li key={item.id} className="flex items-start gap-2.5">
            {item.completed ? <Check aria-label="Done" className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : <span aria-label="Not done" role="img" className="mt-1 h-3 w-3 shrink-0 rounded-[3px] border border-neutral-mark mx-0.5" />}
            <span className={cn("min-w-0 break-words", item.completed && "text-muted-foreground")}>{item.title}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function WorkingNow() {
  const { project, openTask } = useProject();
  const query = useProjectLogsQuery(project.id);
  if (query.isLoading) return <Skeleton className="h-24 w-full rounded-lg" />;
  if (query.error) return <Panel title="Working now"><Failed what="Running timers" retry={() => void query.refetch()} /></Panel>;
  const running = runningNow(query.data ?? [], Date.now());
  if (running.length === 0) return <Panel title="Working now"><Quiet>No task timer is running.</Quiet></Panel>;
  return (
    <Panel title="Working now">
      <ul className={cn(BODY, "flex flex-col gap-3")}>
        {running.map((entry) => (
          <li key={entry.id} className="flex items-start gap-2.5">
            <Dot className="mt-1.5 bg-success" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span>{entry.actorName}</span>
              <button type="button" onClick={() => openTask(entry.taskId!)} className={cn(LINK, "font-normal text-muted-foreground")}>{entry.taskTitle ?? `Task ${entry.taskId}`}</button>
            </span>
            <span className="shrink-0 text-muted-foreground">{formatDistanceToNowStrict(entry.occurredAt)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Meetings() {
  const { project } = useProject();
  const query = useQuery(["project-management", "meetings", project.id], () => taskDetailsApi.getTaskMeetings(project.id), { staleTime: 30 * 1000 });
  if (query.isLoading) return <Skeleton className="h-24 w-full rounded-lg" />;
  if (query.error) return <Panel title="Upcoming meetings"><Failed what="Meetings" retry={() => void query.refetch()} /></Panel>;
  const today = startOfDay(new Date());
  const upcoming = (query.data ?? [])
    .map((meeting) => ({ ...meeting, at: new Date(`${meeting.meetingDate.slice(0, 10)}T${/^\d\d:\d\d/.test(meeting.meetingTime) ? meeting.meetingTime.slice(0, 5) : "00:00"}`) }))
    .filter((meeting) => meeting.at >= today)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  if (upcoming.length === 0) return <Panel title="Upcoming meetings"><Quiet>None planned. Meetings are scheduled from a task.</Quiet></Panel>;
  return (
    <Panel title="Upcoming meetings">
      <ul className={cn(BODY, "flex flex-col gap-3")}>
        {upcoming.slice(0, 5).map((meeting) => (
          <li key={meeting.id} className="flex items-start gap-3">
            <span className="min-w-0 flex-1">
              <span className="block break-words font-medium">{meeting.title || "Meeting"}</span>
              <span className="text-muted-foreground">
                {meeting.at < addDays(today, 1) ? "Today" : format(meeting.at, "EEE d MMM")}, {format(meeting.at, "h:mm aaa")}
              </span>
            </span>
            {/^https?:/i.test(meeting.meetingUrl) && (
              <Button variant="outline" size="sm" className="shrink-0 text-sm" asChild>
                <a href={meeting.meetingUrl} target="_blank" rel="noopener noreferrer">Join</a>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
