import { useMemo, type ReactNode } from "react";
import { useQuery } from "react-query";
import { Link, useNavigate } from "react-router-dom";
import { addDays, differenceInCalendarDays, format, formatDistanceToNowStrict, isValid, startOfWeek } from "date-fns";
import { Activity, AlertTriangle, AppWindow, BarChart3, CalendarDays, CheckCircle2, Clock, Flag, FolderKanban, Scale, Users, Wallet, type LucideIcon } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { Dot, LegendItem, Message, Panel, errorText } from "@/components/page/Page";
import { useCurrency } from "@/lib/currency";
import { formatDuration } from "@/lib/formatDuration";
import { TASK_STATUSES, TASK_STATUS_META, isClosedStatus } from "@/lib/taskStatus";
import { parseUtc } from "@/lib/utcDate";
import { cn } from "@/lib/utils";
import { fetchActivityLog, fetchLaborCost, fetchMeetings, fetchThroughput } from "@/pages/Reports/api";
import { getDailyActivity, getTopApps } from "@/services/companyDashboard";
import { getCompanyOverviewProjects } from "@/services/companyOverview";
import type { CompanyTask } from "@/services/companyTasks";

const TASKS_PATH = "/app/task-management";
const ACTIVITY_PATH = "/app/reports/task-activity";
const MINUTE = 60 * 1000;
const DAYS = 7;
const dayKey = (date: Date) => format(date, "yyyy-MM-dd");
const plural = (count: number, one: string, many = `${one}s`) => (count === 1 ? one : many);

export const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "?";

/** Soft tint with a matching ink; the same pairs the sidebar icons use. */
export const TONES = {
  indigo: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  sky: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  emerald: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  rose: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  violet: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  amber: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  orange: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  cyan: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
  slate: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
};
export type Tone = keyof typeof TONES;

export function IconChip({ icon: Icon, tone, className }: { icon: LucideIcon; tone: Tone; className?: string }) {
  return (
    <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md", TONES[tone], className)}>
      <Icon className="h-4 w-4" aria-hidden />
    </span>
  );
}

const AVATAR_TONES: Tone[] = ["indigo", "emerald", "violet", "orange", "sky", "rose", "cyan", "amber"];
/** The same person always gets the same colour. */
const toneOfName = (name: string) => AVATAR_TONES[Array.from(name).reduce((sum, char) => sum + char.charCodeAt(0), 0) % AVATAR_TONES.length];

export function PersonAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <Avatar className={cn("h-7 w-7", className)} aria-hidden>
      <AvatarFallback className={cn("text-[11px] font-semibold", TONES[toneOfName(name)])}>{initialsOf(name)}</AvatarFallback>
    </Avatar>
  );
}

/* Shared queries: the tiles and the panels read the same cached answers. */
/** The most the projects endpoint returns in one call. */
export const PROJECT_LIMIT = 20;
export const useDailyActivity = () =>
  useQuery(["company-dashboard", "daily-activity", DAYS], () => getDailyActivity(DAYS), { staleTime: MINUTE, refetchInterval: 5 * MINUTE });
export const useActiveProjects = () =>
  useQuery(["company-dashboard", "projects"], () => getCompanyOverviewProjects(PROJECT_LIMIT), { staleTime: MINUTE });

export const isBehind = (project: { status: string; dueDate: string | null }, now: Date) => {
  if (project.status === "completed") return false;
  if (project.status === "delayed" || project.status === "at-risk") return true;
  const due = project.dueDate ? new Date(project.dueDate) : null;
  return !!due && isValid(due) && differenceInCalendarDays(due, now) < 0;
};

function SeeAll({ to, children = "See all" }: { to: string; children?: ReactNode }) {
  return (
    <Button asChild variant="ghost" size="sm" className="-mr-2 px-2 text-sm">
      <Link to={to}>{children}</Link>
    </Button>
  );
}

const Quiet = ({ children }: { children: ReactNode }) => <p className="px-[18px] pb-5 pt-2 text-sm text-muted-foreground">{children}</p>;
const Rows = ({ count = 5 }: { count?: number }) => (
  <div className="space-y-3 px-[18px] pb-4 pt-1">{Array.from({ length: count }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)}</div>
);

/* ---------- Headline tiles ---------- */

function StatTile({ label, value, note, icon, tone, to }: {
  label: string;
  /** undefined = still loading, null = could not be loaded. */
  value: ReactNode | undefined | null;
  note?: ReactNode;
  icon: LucideIcon;
  tone: Tone;
  to: string;
}) {
  return (
    <Link to={to} className="group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="flex h-full items-center gap-3 rounded-lg px-3.5 py-3 shadow-none transition-colors group-hover:border-primary/40 group-hover:bg-muted/40">
        <IconChip icon={icon} tone={tone} className="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-muted-foreground" title={label}>{label}</p>
          <p className="flex items-baseline gap-2">
            {value === undefined ? (
              <Skeleton className="my-1 h-5 w-14" />
            ) : (
              <span className="whitespace-nowrap text-xl font-semibold leading-7 tabular-nums">{value ?? "–"}</span>
            )}
            <span className="truncate text-xs text-muted-foreground">{value === null ? "Not loaded" : value !== undefined && note}</span>
          </p>
        </div>
      </Card>
    </Link>
  );
}

/** undefined while loading, null on error. */
const settle = <T, R>(query: { data?: T; error: unknown }, pick: (data: T) => R) =>
  query.data !== undefined ? pick(query.data) : query.error ? null : undefined;

export function StatTiles({ working, people, notIn, tasks, tasksError, now }: {
  working?: number;
  people?: number;
  notIn?: number;
  tasks?: CompanyTask[];
  tasksError: unknown;
  now: Date;
}) {
  const currency = useCurrency();
  const today = dayKey(now);
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const thisWeek = dayKey(weekStart);
  const lastWeek = dayKey(addDays(weekStart, -7));

  const daily = useDailyActivity();
  const projects = useActiveProjects();
  const throughput = useQuery(["company-dashboard", "throughput", lastWeek, today], () => fetchThroughput({ fromDate: lastWeek, toDate: today }), { staleTime: MINUTE });
  const labour = useQuery(["company-dashboard", "labour", thisWeek, today], () => fetchLaborCost({ fromDate: thisWeek, toDate: today }), { staleTime: 5 * MINUTE });

  const todayActivity = daily.data?.find((entry) => entry.day === today);
  const activeToday = todayActivity ? todayActivity.taskSeconds + todayActivity.noTaskSeconds : 0;
  const completed = (from: string, before?: string) =>
    throughput.data?.filter((row) => row.day.slice(0, 10) >= from && (!before || row.day.slice(0, 10) < before)).reduce((sum, row) => sum + row.completed, 0) ?? 0;
  const change = completed(thisWeek) - completed(lastWeek, thisWeek);
  const open = tasks?.filter((task) => !isClosedStatus(task.status));
  const overdue = open?.filter((task) => task.overdue);
  const urgent = overdue?.filter((task) => task.priority === "high" || task.priority === "urgent").length ?? 0;
  const behind = projects.data?.filter((project) => isBehind(project, now)).length ?? 0;
  const labourHours = labour.data?.reduce((sum, row) => sum + row.loggedHours, 0) ?? 0;

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <StatTile
        label="Working now"
        icon={Users}
        tone="indigo"
        to="/app/attendance"
        value={working === undefined || people === undefined ? undefined : <>{working}<span className="text-sm font-normal text-muted-foreground"> / {people}</span></>}
        note={notIn ? `${notIn} not in` : "All in"}
      />
      <StatTile
        label="Active time today"
        icon={Clock}
        tone="sky"
        to={ACTIVITY_PATH}
        value={settle(daily, () => formatDuration(activeToday))}
        note={activeToday > 0 ? `${Math.round(((todayActivity?.taskSeconds ?? 0) / activeToday) * 100)}% on a task` : "No activity"}
      />
      <StatTile
        label="Completed this week"
        icon={CheckCircle2}
        tone="emerald"
        to="/app/reports/throughput"
        value={settle(throughput, () => completed(thisWeek))}
        note={change === 0 ? "Same as last week" : `${change > 0 ? "+" : "−"}${Math.abs(change)} vs last week`}
      />
      <StatTile
        label="Overdue tasks"
        icon={AlertTriangle}
        tone="rose"
        to={`${TASKS_PATH}?status=overdue`}
        value={overdue ? overdue.length : tasksError ? null : undefined}
        note={overdue?.length ? (urgent ? `${urgent} high priority` : "None urgent") : "Nothing late"}
      />
      <StatTile
        label="Active projects"
        icon={FolderKanban}
        tone="violet"
        to="/app/projects"
        value={settle(projects, (list) => (list.length >= PROJECT_LIMIT ? `${PROJECT_LIMIT}+` : list.length))}
        note={behind ? `${behind} behind` : projects.data?.length ? "On schedule" : "None yet"}
      />
      <StatTile
        label="Labour cost, this week"
        icon={Wallet}
        tone="amber"
        to="/app/reports/labor-cost"
        value={settle(labour, (rows) => currency.format(rows.reduce((sum, row) => sum + row.laborCost, 0)))}
        note={`${formatDuration(labourHours * 3600)} logged`}
      />
    </div>
  );
}

/* ---------- Active time, last 7 days ---------- */

const activeConfig = {
  taskHours: { label: "On a task", color: "var(--brand)" },
  noTaskHours: { label: "No task running", color: "var(--warning)" },
} satisfies ChartConfig;

export function ActiveTime({ className }: { className?: string }) {
  const query = useDailyActivity();
  const points = useMemo(
    () => (query.data ?? []).map((entry) => ({ ...entry, taskHours: entry.taskSeconds / 3600, noTaskHours: entry.noTaskSeconds / 3600 })),
    [query.data]
  );
  const total = (key: "taskSeconds" | "noTaskSeconds") => points.reduce((sum, point) => sum + point[key], 0);
  const empty = total("taskSeconds") + total("noTaskSeconds") === 0;

  return (
    <Panel className={className} title="Active time, last 7 days" icon={<IconChip icon={BarChart3} tone="sky" />} aside={<SeeAll to={ACTIVITY_PATH}>Details</SeeAll>}>
      <div className="px-[18px] pb-4">
        {query.error ? (
          <Message title="This chart could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        ) : query.isLoading ? (
          <Skeleton className="mt-2 h-52 w-full" />
        ) : empty ? (
          <Message title="No activity in the last 7 days" description="Active time appears here once the desktop agent reports it." />
        ) : (
          <>
            <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
              <LegendItem className="bg-brand">On a task {formatDuration(total("taskSeconds"))}</LegendItem>
              <LegendItem className="bg-warning">No task running {formatDuration(total("noTaskSeconds"))}</LegendItem>
            </div>
            <ChartContainer config={activeConfig} className="aspect-auto h-[200px] w-full">
              <BarChart accessibilityLayer data={points} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} tickCount={4} tickFormatter={(hours: number) => `${Math.round(hours * 10) / 10}h`} />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, name) => (
                        <span className="flex w-full items-center gap-2">
                          <span aria-hidden className="h-2.5 w-2.5 rounded-[2px]" style={{ background: `var(--color-${name})` }} />
                          <span className="text-muted-foreground">{activeConfig[name as keyof typeof activeConfig]?.label}</span>
                          <span className="ml-auto pl-3 font-medium tabular-nums">{formatDuration(Number(value) * 3600)}</span>
                        </span>
                      )}
                    />
                  }
                />
                <Bar dataKey="taskHours" stackId="active" fill="var(--color-taskHours)" stroke="var(--card)" strokeWidth={1} maxBarSize={28} isAnimationActive={false} />
                <Bar dataKey="noTaskHours" stackId="active" fill="var(--color-noTaskHours)" stroke="var(--card)" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
              </BarChart>
            </ChartContainer>
          </>
        )}
      </div>
    </Panel>
  );
}

/* ---------- Lists with a meter ---------- */

function MeterRow({ lead, name, note, share, value, tone = "bg-brand" }: { lead?: ReactNode; name: string; note?: ReactNode; share: number; value: ReactNode; tone?: string }) {
  return (
    <li className="flex items-center gap-3 py-2">
      {lead}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="truncate font-medium" title={name}>{name}</span>
          <span className="shrink-0 tabular-nums text-muted-foreground">{value}</span>
        </div>
        <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
          <span className={cn("block h-full rounded-full", tone)} style={{ width: `${Math.min(100, Math.max(2, share))}%` }} />
        </span>
        {note && <span className="mt-1 block text-xs text-muted-foreground">{note}</span>}
      </div>
    </li>
  );
}

export function TopApps() {
  const query = useQuery(["company-dashboard", "top-apps", DAYS], () => getTopApps(DAYS), { staleTime: 5 * MINUTE });
  const apps = query.data ?? [];
  const max = apps[0]?.activeSeconds || 1;

  return (
    <Panel title="Most used applications" icon={<IconChip icon={AppWindow} tone="violet" />} aside={<span className="text-sm text-muted-foreground">Last 7 days</span>}>
      {query.error ? (
        <Message title="Applications could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
      ) : query.isLoading ? (
        <Rows />
      ) : apps.length === 0 ? (
        <Quiet>No application use has been recorded in the last 7 days.</Quiet>
      ) : (
        <ul className="px-[18px] pb-3">
          {apps.map((app) => (
            <MeterRow
              key={app.name}
              lead={
                app.icon ? (
                  <img src={app.icon} alt="" width={28} height={28} className="h-7 w-7 shrink-0 object-contain" />
                ) : (
                  <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold", TONES[toneOfName(app.name)])} aria-hidden>
                    {app.name.slice(0, 2).toUpperCase()}
                  </span>
                )
              }
              tone="bg-violet-500"
              name={app.name}
              share={(app.activeSeconds / max) * 100}
              value={formatDuration(app.activeSeconds)}
              note={app.people > 1 ? `${app.people} people` : undefined}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function Workload({ tasks, loading, error }: { tasks?: CompanyTask[]; loading: boolean; error: unknown }) {
  const people = useMemo(() => {
    const byName = new Map<string, { name: string; open: number; overdue: number; hours: number }>();
    for (const task of tasks ?? []) {
      if (isClosedStatus(task.status)) continue;
      for (const name of task.assignees) {
        const person = byName.get(name) ?? { name, open: 0, overdue: 0, hours: 0 };
        byName.set(name, person);
        person.open += 1;
        person.overdue += Number(task.overdue);
        person.hours += task.estimatedHours ?? 0;
      }
    }
    return Array.from(byName.values()).sort((a, b) => b.open - a.open || a.name.localeCompare(b.name));
  }, [tasks]);
  const max = people[0]?.open || 1;

  return (
    <Panel title="Workload" icon={<IconChip icon={Scale} tone="emerald" />} aside={<SeeAll to="/app/reports/workload">Report</SeeAll>}>
      {error ? (
        <Message title="Workload could not be loaded" description={errorText(error)} />
      ) : loading ? (
        <Rows />
      ) : people.length === 0 ? (
        <Quiet>No open tasks are assigned to anyone.</Quiet>
      ) : (
        <ul className="px-[18px] pb-3">
          {people.slice(0, 6).map((person) => (
            <MeterRow
              key={person.name}
              lead={<PersonAvatar name={person.name} />}
              name={person.name}
              share={(person.open / max) * 100}
              tone={person.overdue ? "bg-rose-500" : "bg-emerald-500"}
              value={`${person.open} open`}
              note={
                [person.hours > 0 && `${Math.round(person.hours * 10) / 10}h estimated`, person.overdue > 0 && `${person.overdue} overdue`]
                  .filter(Boolean)
                  .join(", ") || undefined
              }
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ---------- Tasks by status ---------- */

export function TaskStatusBar({ tasks }: { tasks?: CompanyTask[] }) {
  const counts = TASK_STATUSES.filter((status) => status !== "cancelled")
    .map((status) => ({ status, count: tasks?.filter((task) => task.status === status).length ?? 0 }))
    .filter((entry) => entry.count > 0);
  const total = counts.reduce((sum, entry) => sum + entry.count, 0);
  if (!total) return null;

  return (
    <div className="border-t px-[18px] py-4">
      <p className="mb-2 text-sm font-medium">{total} {plural(total, "task")} by status</p>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={counts.map((entry) => `${TASK_STATUS_META[entry.status].label} ${entry.count}`).join(", ")}>
        {counts.map((entry) => (
          <span key={entry.status} className={cn("h-full", TASK_STATUS_META[entry.status].dot)} style={{ flexGrow: entry.count }} title={`${TASK_STATUS_META[entry.status].label}: ${entry.count}`} />
        ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {counts.map((entry) => (
          <li key={entry.status} className="flex items-center gap-1.5">
            <Dot className={TASK_STATUS_META[entry.status].dot} />
            {TASK_STATUS_META[entry.status].label}
            <span className="tabular-nums text-muted-foreground">{entry.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Upcoming ---------- */

const dayLabel = (date: Date, now: Date) => {
  const days = differenceInCalendarDays(date, now);
  return days === 0 ? "Today" : days === 1 ? "Tomorrow" : format(date, "EEE d MMM");
};

export function Upcoming({ tasks, now }: { tasks?: CompanyTask[]; now: Date }) {
  const navigate = useNavigate();
  const from = dayKey(now);
  const to = dayKey(addDays(now, DAYS));
  const meetings = useQuery(["company-dashboard", "meetings", from, to], () => fetchMeetings({ fromDate: from, toDate: to }), { staleTime: 5 * MINUTE });

  const items = useMemo(() => {
    const due = (tasks ?? [])
      .filter((task) => !isClosedStatus(task.status) && task.dueDate && differenceInCalendarDays(task.dueDate, now) >= 0 && differenceInCalendarDays(task.dueDate, now) <= DAYS)
      .map((task) => ({
        key: `t${task.taskId}`,
        at: task.dueDate as Date,
        timed: false,
        title: task.title,
        note: [task.projectName, task.assignees.join(", ")].filter(Boolean).join(" · ") || "Not assigned",
        icon: Flag,
        tone: "rose" as Tone,
        open: () => navigate(`${TASKS_PATH}?task=${task.taskId}`),
      }));
    const meets = (meetings.data ?? []).flatMap((meeting) => {
      const at = meeting.meetingDate ? new Date(`${meeting.meetingDate.slice(0, 10)}T${meeting.meetingTime ?? "00:00:00"}`) : null;
      if (!at || !isValid(at)) return [];
      return [{
        key: `m${meeting.meetingId}`,
        at,
        timed: !!meeting.meetingTime,
        title: meeting.title,
        note: [meeting.projectName, `Organised by ${meeting.organizer}`].filter(Boolean).join(" · "),
        icon: CalendarDays,
        tone: "sky" as Tone,
        open: () => navigate("/app/reports/meetings"),
      }];
    });
    return [...due, ...meets].sort((a, b) => a.at.getTime() - b.at.getTime());
  }, [tasks, meetings.data, now, navigate]);

  return (
    <Panel title="Coming up in the next 7 days" icon={<IconChip icon={CalendarDays} tone="sky" />} aside={items.length > 0 ? <Badge variant="secondary">{items.length}</Badge> : undefined}>
      {!tasks && meetings.isLoading ? (
        <Rows count={4} />
      ) : items.length === 0 ? (
        <Quiet>No task deadlines or meetings in the next 7 days.</Quiet>
      ) : (
        <ul className="px-[18px] pb-3">
          {items.slice(0, 7).map((item) => (
            <li key={item.key} className="border-b last:border-b-0">
              <button type="button" onClick={item.open} className="group flex w-full items-center gap-3 rounded-sm py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <IconChip icon={item.icon} tone={item.tone} className="h-8 w-8" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium group-hover:text-brand-ink group-hover:underline">{item.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{item.note}</span>
                </span>
                <span className="shrink-0 text-right text-sm text-muted-foreground">
                  {dayLabel(item.at, now)}
                  {item.timed && <span className="block text-xs">{format(item.at, "h:mm aaa")}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ---------- Recent activity ---------- */

export function RecentActivity({ now }: { now: Date }) {
  const from = dayKey(addDays(now, -14));
  const to = dayKey(now);
  const query = useQuery(["company-dashboard", "activity", from, to], () => fetchActivityLog({ fromDate: from, toDate: to }), {
    staleTime: MINUTE,
    refetchInterval: 2 * MINUTE,
  });
  const events = useMemo(
    () =>
      (query.data ?? [])
        .map((event) => ({ ...event, at: parseUtc(event.occurredAt) }))
        .sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0))
        .slice(0, 7),
    [query.data]
  );

  return (
    <Panel title="Recent activity" icon={<IconChip icon={Activity} tone="rose" />} aside={<SeeAll to="/app/reports/activity-log">Activity log</SeeAll>}>
      {query.error ? (
        <Message title="Activity could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
      ) : query.isLoading ? (
        <Rows count={4} />
      ) : events.length === 0 ? (
        <Quiet>Nothing has changed on tasks in the last 14 days.</Quiet>
      ) : (
        <ul className="px-[18px] pb-3">
          {events.map((event) => (
            <li key={event.historyId} className="flex items-start gap-3 border-b py-2.5 last:border-b-0">
              <PersonAvatar name={event.actorName} className="mt-0.5" />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block truncate">
                  <span className="font-medium">{event.actorName}</span> <span className="text-muted-foreground">{event.title}</span>
                </span>
                <span className="block truncate text-xs text-muted-foreground">{event.taskTitle || event.summary || event.projectName}</span>
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">{event.at ? formatDistanceToNowStrict(event.at, { addSuffix: true }) : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
