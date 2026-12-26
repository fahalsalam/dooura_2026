import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { useNavigate } from "react-router-dom";
import { differenceInCalendarDays, format } from "date-fns";
import { AlertTriangle, BellRing, CalendarClock, ClipboardCheck, FolderKanban, Link2Off, ListChecks, MonitorOff, TimerOff, UserMinus, UserX, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DayRibbon, RibbonScale, dayAxis } from "@/components/page/DayRibbon";
import { Dot, LegendItem, Message, Page, PageHeader, Panel, errorText } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { isClosedStatus } from "@/lib/taskStatus";
import { cn } from "@/lib/utils";
import { parseUtc } from "@/lib/utcDate";
import { fetchAttendance } from "@/pages/Reports/api";
import { agentAdminApi } from "@/services/agentAdmin";
import { getCompanyTaskThroughput, type CompanyRange } from "@/services/companyOverview";
import { useCompanyTasks, type CompanyTask } from "@/services/companyTasks";
import { TEAM_DAY_KEY, getTeamDay, type TeamMemberDay } from "@/services/taskActivity";
import { HeaderTitle } from "@/components/shell/HeaderTitle";
import { ActiveTime, IconChip, PersonAvatar, RecentActivity, StatTiles, TaskStatusBar, TopApps, Upcoming, Workload, isBehind, useActiveProjects } from "./CompanyDashboardPanels";

/** The agent uploads every few minutes, so "now" allows for one missed upload. */
const NOW_WINDOW_MS = 10 * 60 * 1000;
const TEAM_LIMIT = 8;
/** A PC that has not reported for a day is worth a look. */
const DEVICE_SILENT_MS = 24 * 60 * 60 * 1000;
const TASKS_PATH = "/app/task-management";
const ACTIVITY_PATH = "/app/reports/task-activity";

export default function CompanyOverviewDashboard() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const today = format(now, "yyyy-MM-dd");
  const team = useQuery([TEAM_DAY_KEY, today], () => getTeamDay(today), { refetchInterval: 60 * 1000 });
  const tasks = useCompanyTasks();
  const people = team.data;

  return (
    <Page className="max-w-none">
      <HeaderTitle title="Company dashboard" description={format(now, "EEEE d MMMM, h:mm aaa")} />
      {/* Phones have no room in the top bar, so the title stays in the page there. */}
      <div className="md:hidden">
        <PageHeader title="Company dashboard" description={format(now, "EEEE d MMMM, h:mm aaa")} />
      </div>
      <StatTiles
        working={people?.filter((person) => isWorking(person, now)).length}
        people={people?.length}
        notIn={people?.filter((person) => !person.blocks.length).length}
        tasks={tasks.data}
        tasksError={tasks.error}
        now={now}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <TeamToday people={people} loading={team.isLoading} error={team.error} onRetry={() => void team.refetch()} now={now} />
          <ActiveTime className="flex-1" />
        </div>
        <NeedsAttention people={people} tasks={tasks.data} tasksError={tasks.error} now={now} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <TopApps />
        <Workload tasks={tasks.data} loading={tasks.isLoading} error={tasks.error} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Throughput tasks={tasks.data} />
        <Projects now={now} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Upcoming tasks={tasks.data} now={now} />
        <RecentActivity now={now} />
      </div>
    </Page>
  );
}

const lastBlock = (person: TeamMemberDay) => person.blocks[person.blocks.length - 1];
const isWorking = (person: TeamMemberDay, now: Date) => {
  const last = lastBlock(person);
  return !!last && now.getTime() - last.end.getTime() < NOW_WINDOW_MS;
};

function TeamToday({ people, loading, error, onRetry, now }: {
  people?: TeamMemberDay[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  now: Date;
}) {
  const navigate = useNavigate();
  const [tip, setTip] = useState("");
  const [showAll, setShowAll] = useState(false);
  const today = format(now, "yyyy-MM-dd");
  const attendance = useQuery(["company-dashboard", "attendance", today], () => fetchAttendance({ fromDate: today, toDate: today }), {
    staleTime: 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
  // First check-in of the day per employee.
  const checkIns = useMemo(() => {
    const first = new Map<string, Date>();
    for (const row of attendance.data ?? []) {
      const at = parseUtc(row.checkInTime);
      const key = `u:${row.userId}`;
      if (at && (!first.has(key) || at < (first.get(key) as Date))) first.set(key, at);
    }
    return first;
  }, [attendance.data]);
  const statusOfPerson = (person: TeamMemberDay) => {
    const last = lastBlock(person);
    const checkIn = checkIns.get(person.key);
    const parts = [checkIn && `In ${format(checkIn, "h:mm aaa")}`];
    if (!last) parts.push(checkIn ? "No activity yet" : "Not in today");
    else if (isWorking(person, now)) parts.push(last.taskId ? last.taskName ?? `Task ${last.taskId}` : "No task running");
    else parts.push(`Away since ${format(last.end, "h:mm aaa")}`);
    return parts.filter(Boolean).join(" · ");
  };

  // People with activity first, then those not in; alphabetical inside each.
  const sorted = useMemo(
    () => [...(people ?? [])].sort((a, b) => Number(!a.blocks.length) - Number(!b.blocks.length) || a.name.localeCompare(b.name)),
    [people]
  );
  const axis = useMemo(() => dayAxis(now, sorted.flatMap((person) => person.blocks)), [now, sorted]);
  const working = sorted.filter((person) => isWorking(person, now)).length;
  const visible = showAll ? sorted : sorted.slice(0, TEAM_LIMIT);
  const rowClass = "grid grid-cols-[96px_minmax(0,1fr)_60px] items-center gap-3 sm:grid-cols-[230px_minmax(0,1fr)_72px]";

  return (
    <Panel
      icon={<IconChip icon={Users} tone="indigo" />}
      title={people ? `${working} of ${people.length} ${people.length === 1 ? "person is" : "people are"} working now` : "The team today"}
      aside={
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <LegendItem className="bg-brand">On a task</LegendItem>
          <LegendItem className="bg-warning">No task running</LegendItem>
          <LegendItem className="bg-track">Away</LegendItem>
        </div>
      }
    >
      <div className="px-[18px] pb-3.5">
        {error ? (
          <Message title="The team's day could not be loaded" description={errorText(error)} action={{ label: "Try again", onClick: onRetry }} />
        ) : loading ? (
          <div className="space-y-4 py-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-5 w-full" />)}</div>
        ) : (
          <>
            <p className="mb-2.5 min-h-5 truncate text-sm text-muted-foreground" aria-live="polite">
              {tip || (
                <>
                  <span className="max-sm:hidden">Point at a block to see the task. </span>Select a name to open their activity.
                </>
              )}
            </p>
            <div className={rowClass}>
              <span />
              <RibbonScale axis={axis} />
              <span className="text-right text-xs text-muted-foreground">Active</span>
            </div>
            <ul>
              {visible.map((person) => (
                <li key={person.key} className={cn(rowClass, "h-12")}>
                  <button
                    type="button"
                    title={`See ${person.name}'s activity`}
                    onClick={() => navigate(`${ACTIVITY_PATH}?person=${encodeURIComponent(person.key)}`)}
                    className="group flex min-w-0 items-center gap-2.5 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="relative max-sm:hidden">
                      <PersonAvatar name={person.name} className="h-8 w-8" />
                      <span
                        aria-hidden
                        className={cn("absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-card", isWorking(person, now) ? "bg-success" : "bg-neutral-mark")}
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium group-hover:text-brand-ink group-hover:underline">{person.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{statusOfPerson(person)}</span>
                    </span>
                  </button>
                  <DayRibbon
                    axis={axis}
                    now={now}
                    onHover={setTip}
                    blocks={person.blocks.map((block) => ({
                      start: block.start,
                      end: block.end,
                      onTask: !!block.taskId,
                      label: `${person.name}, ${format(block.start, "h:mm aaa")} to ${format(block.end, "h:mm aaa")}, ${block.taskId ? block.taskName ?? `Task ${block.taskId}` : "no task running"}`,
                    }))}
                  />
                  <span className={cn("text-right text-sm", !person.blocks.length && "text-muted-foreground")}>
                    {person.blocks.length ? formatDuration(person.activeSeconds) : "Not in"}
                  </span>
                </li>
              ))}
            </ul>
            {sorted.length > TEAM_LIMIT && (
              <Button variant="ghost" size="sm" className="-ml-2 mt-1 px-2 text-sm" onClick={() => setShowAll((value) => !value)}>
                {showAll ? "Show fewer" : `Show all ${sorted.length} people`}
              </Button>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}

function NeedsAttention({ people, tasks, tasksError, now }: { people?: TeamMemberDay[]; tasks?: CompanyTask[]; tasksError: unknown; now: Date }) {
  const navigate = useNavigate();
  const devices = useQuery(["company-dashboard", "devices"], () => agentAdminApi.getDevices(), { staleTime: 5 * 60 * 1000 });
  const unlinked = useQuery(["company-dashboard", "unlinked-logins"], () => agentAdminApi.getMappings(true), { staleTime: 5 * 60 * 1000 });

  const open = tasks?.filter((task) => !isClosedStatus(task.status));
  const dueIn = (task: CompanyTask) => (task.dueDate ? differenceInCalendarDays(task.dueDate, now) : null);
  const silent = devices.data?.filter((device) => now.getTime() - (parseUtc(device.lastSeen)?.getTime() ?? 0) > DEVICE_SILENT_MS).length;
  const items = [
    { label: "Overdue tasks", note: "Past their due date", count: open?.filter((task) => task.overdue).length, path: `${TASKS_PATH}?status=overdue`, tone: "urgent", icon: AlertTriangle, chip: "rose" as const },
    { label: "Due in the next 3 days", note: "Open tasks close to their date", count: open?.filter((task) => { const days = dueIn(task); return days !== null && days >= 0 && days <= 3; }).length, path: TASKS_PATH, tone: "soon", icon: CalendarClock, chip: "amber" as const },
    { label: "Waiting for review", note: "Finished, not yet approved", count: open?.filter((task) => task.status === "on-review").length, path: `${TASKS_PATH}?status=on-review`, icon: ClipboardCheck, chip: "violet" as const },
    { label: "Tasks with no assignee", note: "Open and not given to anyone", count: open?.filter((task) => !task.assignees.length).length, path: "/app/reports/unassigned-tasks", icon: UserX, chip: "orange" as const },
    { label: "Working with no task", note: "Active now, timer not started", count: people?.filter((person) => isWorking(person, now) && !lastBlock(person).taskId).length, path: `${ACTIVITY_PATH}?untracked=1`, tone: "soon", icon: TimerOff, chip: "sky" as const },
    { label: "Not in today", note: "No activity recorded yet", count: people?.filter((person) => !person.blocks.length).length, path: "/app/attendance", icon: UserMinus, chip: "slate" as const },
    { label: "Devices not reporting", note: "Silent for more than a day", count: silent, path: "/app/reports/devices", tone: "soon", icon: MonitorOff, chip: "emerald" as const },
    { label: "Logins not linked", note: "Activity with no employee", count: unlinked.data?.length, path: "/app/settings/agents", tone: "soon", icon: Link2Off, chip: "cyan" as const },
  ];
  const projects = new Set(open?.map((task) => task.projectId).filter((id) => id != null)).size;
  const badgeClass = (tone: string | undefined, count: number | undefined) =>
    !count
      ? "border-transparent bg-muted text-muted-foreground"
      : tone === "urgent"
        ? "border-transparent bg-destructive/10 text-destructive"
        : tone === "soon"
          ? "border-transparent bg-warning/15 text-warning"
          : "border-transparent bg-primary/10 text-primary";

  return (
    <Panel title="Needs attention" icon={<IconChip icon={BellRing} tone="rose" />}>
      <ul className="px-[18px]">
        {items.map((item) => (
          <li key={item.label} className="border-b last:border-b-0">
            <button
              type="button"
              onClick={() => navigate(item.path)}
              className="group flex w-full items-center gap-3 rounded-sm py-2.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <IconChip icon={item.icon} tone={item.chip} className="h-8 w-8" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium group-hover:text-brand-ink group-hover:underline">{item.label}</span>
                <span className="block truncate text-xs text-muted-foreground">{item.note}</span>
              </span>
              <Badge variant="outline" className={cn("min-w-8 justify-center px-2 text-sm tabular-nums shadow-none", badgeClass(item.tone, item.count))}>
                {item.count ?? "–"}
              </Badge>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-auto px-[18px] pb-4 pt-3 text-sm text-muted-foreground">
        {tasksError ? "Tasks could not be loaded." : open ? `${open.length} open ${open.length === 1 ? "task" : "tasks"} in ${projects} ${projects === 1 ? "project" : "projects"}` : " "}
      </p>
    </Panel>
  );
}

const chartConfig = {
  created: { label: "Created", color: "var(--neutral-mark)" },
  completed: { label: "Completed", color: "var(--success)" },
} satisfies ChartConfig;

function Throughput({ tasks }: { tasks?: CompanyTask[] }) {
  const [range, setRange] = useState<CompanyRange>("7d");
  const query = useQuery(["company-overview", "throughput", range], () => getCompanyTaskThroughput(range), {
    staleTime: 60 * 1000,
    keepPreviousData: true,
  });
  const points = query.data?.points ?? [];
  const total = (key: "created" | "completed") => points.reduce((sum, point) => sum + point[key], 0);

  return (
    <Panel
      icon={<IconChip icon={ListChecks} tone="indigo" />}
      title="Tasks created and completed"
      aside={
        <Select value={range} onValueChange={(value) => setRange(value as CompanyRange)}>
          <SelectTrigger className="h-8 w-36 shadow-none" aria-label="Period"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      }
    >
      <div className="px-[18px] pb-4">
        {query.error ? (
          <Message title="This chart could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        ) : query.isLoading ? (
          <Skeleton className="mt-2 h-52 w-full" />
        ) : (
          <>
            <div className="mb-2 flex gap-4">
              <LegendItem className="bg-neutral-mark">Created {total("created")}</LegendItem>
              <LegendItem className="bg-success">Completed {total("completed")}</LegendItem>
            </div>
            <ChartContainer config={chartConfig} className="aspect-auto h-[200px] w-full">
              <BarChart accessibilityLayer data={points} barGap={2} margin={{ top: 4, right: 0, bottom: 0, left: -28 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tickCount={4} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="created" fill="var(--color-created)" radius={[4, 4, 0, 0]} maxBarSize={16} isAnimationActive={false} />
                <Bar dataKey="completed" fill="var(--color-completed)" radius={[4, 4, 0, 0]} maxBarSize={16} isAnimationActive={false} />
              </BarChart>
            </ChartContainer>
          </>
        )}
      </div>
      <TaskStatusBar tasks={tasks} />
    </Panel>
  );
}

const PROJECT_STATUS: Record<string, { label: string; dot: string }> = {
  "on-track": { label: "On track", dot: "bg-success" },
  "in-progress": { label: "In progress", dot: "bg-brand" },
  "in-review": { label: "In review", dot: "bg-warning" },
  "at-risk": { label: "At risk", dot: "bg-warning" },
  delayed: { label: "Delayed", dot: "bg-destructive" },
  completed: { label: "Completed", dot: "bg-success" },
};
const statusOf = (status: string) =>
  PROJECT_STATUS[status] ?? { label: status.charAt(0).toUpperCase() + status.slice(1).replace(/-/g, " "), dot: "bg-neutral-mark" };

function Projects({ now }: { now: Date }) {
  const navigate = useNavigate();
  const query = useActiveProjects();
  const projects = (query.data ?? []).slice(0, 6);

  return (
    <Panel
      icon={<IconChip icon={FolderKanban} tone="violet" />}
      title="Projects"
      aside={<Button variant="ghost" size="sm" className="-mr-2 px-2 text-sm" onClick={() => navigate("/app/projects")}>See all</Button>}
    >
      {query.error ? (
        <Message title="Projects could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
      ) : query.isLoading ? (
        <div className="px-[18px] pb-4"><Skeleton className="h-52 w-full" /></div>
      ) : projects.length === 0 ? (
        <Message title="No active projects" description="Projects group tasks so you can follow progress here." action={{ label: "Create a project", onClick: () => navigate("/app/projects/new") }} />
      ) : (
        <Table className="min-w-[560px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[36%] pl-[18px]">Project</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-[18px]">Due</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {projects.map((project) => {
              const status = statusOf(project.status);
              const due = project.dueDate ? new Date(project.dueDate) : null;
              const late = isBehind(project, now);
              return (
                <TableRow key={project.projectId}>
                  <TableCell className="pl-[18px]">
                    <button
                      type="button"
                      onClick={() => navigate(`/app/projects/${project.projectId}`)}
                      className="rounded-sm text-left font-medium hover:text-brand-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {project.name}
                    </button>
                    <span className="block truncate text-xs text-muted-foreground">{project.client}</span>
                  </TableCell>
                  <TableCell>
                    {project.owner ? (
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        <PersonAvatar name={project.owner.name} className="h-6 w-6" />
                        <span className="max-xl:hidden">{project.owner.name}</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">–</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2 tabular-nums">
                      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-track">
                        <span className={cn("block h-full rounded-full", late ? "bg-destructive" : "bg-brand")} style={{ width: `${project.progress}%` }} />
                      </span>
                      {Math.round(project.progress)}%
                    </span>
                  </TableCell>
                  <TableCell><span className="flex items-center gap-2 whitespace-nowrap"><Dot className={status.dot} />{status.label}</span></TableCell>
                  <TableCell className={cn("whitespace-nowrap pr-[18px]", late && due && "font-medium text-destructive")}>{due && !Number.isNaN(due.getTime()) ? format(due, "d MMM") : "–"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}
