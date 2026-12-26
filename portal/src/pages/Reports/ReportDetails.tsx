// Side panels that open from a report row.
import type { ReactNode } from "react";
import { useQuery } from "react-query";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SheetClose, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Message, errorText } from "@/components/page/Page";
import { describeHistory, parseHistoryTime } from "@/lib/taskHistory";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";
import { useAppSelector } from "@/store/hooks";
import { canViewModule } from "@/utils/permission-utils";
import { fetchMemberDetail, fetchProjectDetail, fetchSessionDetail, fetchTaskDetail } from "./api";
import { Meter, dateText, hoursText, percent, plural, timeText, total } from "./reportParts";
import type { ReportScope } from "./ReportPage";
import { sessionStatus } from "./sessionStatus";

function Panel({ title, description, action, children }: { title: string; description: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <SheetDescription>{description}</SheetDescription>
          <SheetTitle className="break-words text-lg font-semibold leading-6">{title}</SheetTitle>
        </div>
        <SheetClose asChild>
          <Button variant="ghost" size="icon" aria-label="Close details"><X /></Button>
        </SheetClose>
      </div>
      {children}
      {action && <div>{action}</div>}
    </div>
  );
}

/** Loading, error and empty states of a panel's own request. */
function Loaded<T>({ query, empty, children }: { query: { data?: T; error: unknown; isLoading: boolean; refetch: () => unknown }; empty: string; children: (data: T) => ReactNode }) {
  if (query.isLoading) return <Skeleton className="h-40 w-full" />;
  if (query.error) return <Message title="Details could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />;
  if (!query.data || (Array.isArray(query.data) && query.data.length === 0)) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return <>{children(query.data)}</>;
}

function BarList({ items }: { items: Array<{ id: number; name: string; note: string; hours: number }> }) {
  const longest = Math.max(0, ...items.map((item) => item.hours));
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id} className="border-b py-2.5 text-sm last:border-b-0">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-medium" title={item.name}>{item.name}</span>
            <span className="shrink-0 tabular-nums">{hoursText(item.hours)}</span>
          </div>
          <div className="mt-1 flex items-center gap-3">
            <Meter share={percent(item.hours, longest)} className="flex-1" />
            <span className="shrink-0 text-[13px] text-muted-foreground">{item.note}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function MemberDetail({ userId, userName, scope }: { userId: number; userName: string; scope: ReportScope }) {
  const { fromDate, toDate } = scope;
  const query = useQuery(["report", "member-detail", userId, fromDate, toDate], () => fetchMemberDetail({ userId, fromDate, toDate }));
  const period = fromDate === toDate ? dateText(fromDate) : `${dateText(fromDate)} to ${dateText(toDate)}`;
  return (
    // The project filter does not apply here, so say so when one is set.
    <Panel title={userName} description={scope.projectId ? `All projects, ${period}` : period}>
      <Loaded query={query} empty="No time logged in this period.">
        {(rows) => (
          <section>
            <h3 className="text-sm font-semibold">{hoursText(total(rows, (row) => row.loggedHours))} on {rows.length} {plural(rows.length, "project")}</h3>
            <BarList items={rows.map((row) => ({ id: row.projectId, name: row.projectName, hours: row.loggedHours, note: `${row.tasksWorked} ${plural(row.tasksWorked, "task")}` }))} />
          </section>
        )}
      </Loaded>
    </Panel>
  );
}

export function ProjectDetail({ projectId, projectName }: { projectId: number; projectName: string }) {
  const navigate = useNavigate();
  const isAdmin = useAppSelector(selectIsAdmin);
  const roleContext = useAppSelector(selectAuthUser)?.roleContext ?? null;
  // The list also has people with a task but no time yet.
  const workers = (rows: Array<{ loggedHours: number }>) => rows.filter((row) => row.loggedHours > 0).length;
  const query = useQuery(["report", "project-detail", projectId], () => fetchProjectDetail(projectId));
  return (
    <Panel
      title={projectName}
      description="All time logged so far"
      action={(isAdmin || canViewModule("projectmanagement", roleContext)) && <Button onClick={() => navigate(`/app/projects/${projectId}`)}>Open project</Button>}
    >
      <Loaded query={query} empty="Nobody has worked on this project yet.">
        {(rows) => (
          <section>
            <h3 className="text-sm font-semibold">{hoursText(total(rows, (row) => row.loggedHours))} by {workers(rows)} {plural(workers(rows), "person", "people")}</h3>
            <BarList items={rows.map((row) => ({ id: row.userId, name: row.userName, hours: row.loggedHours, note: `${row.completedTasks} of ${row.assignedTasks} tasks completed` }))} />
          </section>
        )}
      </Loaded>
    </Panel>
  );
}

export function TaskDetail({ taskId, title, projectName }: { taskId: number; title: string; projectName: string | null }) {
  const navigate = useNavigate();
  const isAdmin = useAppSelector(selectIsAdmin);
  const query = useQuery(["report", "task-detail", taskId], () => fetchTaskDetail(taskId));
  return (
    <Panel
      title={title}
      description={`#${taskId}${projectName ? `, ${projectName}` : ""}`}
      // Other roles can only open tasks assigned to them.
      action={isAdmin && <Button onClick={() => navigate(`/app/task-management/${taskId}`)}>Open full task</Button>}
    >
      <section>
        <h3 className="mb-1 text-sm font-semibold">History</h3>
        <Loaded query={query} empty="No history recorded for this task.">
          {(rows) => (
            <ul>
              {rows.map((row) => {
                const entry = { EventType: row.eventType, Title: row.title, Summary: row.summary, OccurredAt: row.occurredAt };
                return (
                  <li key={row.historyId} className="border-b py-2.5 text-sm last:border-b-0">
                    <span className="block break-words">{describeHistory(entry) || row.eventType}</span>
                    <span className="text-[13px] text-muted-foreground">{row.actorName}, {format(parseHistoryTime(entry), "d MMM yyyy, h:mm aaa")}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Loaded>
      </section>
    </Panel>
  );
}

export function SessionDetail({ sessionId, userName, date }: { sessionId: number; userName: string; date: string | null }) {
  const query = useQuery(["report", "session-detail", sessionId], () => fetchSessionDetail(sessionId));
  return (
    <Panel title={userName} description={dateText(date)}>
      <Loaded query={query} empty="This session no longer exists.">
        {(session) => {
          const whole = session!.workingHours + session!.breakHours + session!.lunchHours;
          const status = sessionStatus(session!);
          return (
            <>
              {whole > 0 && <TimeSplit working={session!.workingHours} rest={session!.breakHours} lunch={session!.lunchHours} />}
              <dl className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-3 text-sm [&_dt]:text-muted-foreground">
                <dt>Status</dt><dd>{status.label}</dd>
                <dt>Check-in</dt><dd>{timeText(session!.checkInTime)}</dd>
                <dt>Check-out</dt><dd>{timeText(session!.checkOutTime)}</dd>
                <dt>Working</dt><dd>{hoursText(session!.workingHours)}</dd>
                <dt>Break</dt><dd>{hoursText(session!.breakHours)}</dd>
                <dt>Lunch</dt><dd>{hoursText(session!.lunchHours)}</dd>
              </dl>
              {status.key === "forgotten" && <p className="text-sm text-muted-foreground">No hours are counted because this session was never checked out.</p>}
            </>
          );
        }}
      </Loaded>
    </Panel>
  );
}

/** One bar split into working, break and lunch time. */
export function TimeSplit({ working, rest, lunch }: { working: number; rest: number; lunch: number }) {
  const parts = [
    { name: "Working", hours: working, tone: "bg-brand" },
    { name: "Break", hours: rest, tone: "bg-warning" },
    { name: "Lunch", hours: lunch, tone: "bg-neutral-mark" },
  ].filter((part) => part.hours > 0);
  return (
    <span className="flex h-2 w-full gap-0.5" role="img" aria-label={parts.map((part) => `${part.name} ${hoursText(part.hours)}`).join(", ")}>
      {parts.map((part) => (
        <span key={part.name} title={`${part.name} ${hoursText(part.hours)}`} className={`min-w-[3px] rounded-[2px] ${part.tone}`} style={{ flexGrow: part.hours, flexBasis: 0 }} />
      ))}
    </span>
  );
}
