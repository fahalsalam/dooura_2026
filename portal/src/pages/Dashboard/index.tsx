import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { useNavigate } from "react-router-dom";
import { format, isToday, isYesterday, subDays } from "date-fns";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { DayRibbon, RibbonScale, dayAxis, type RibbonBlock } from "@/components/page/DayRibbon";
import { Dot, LegendItem, Message, Page, PageHeader, Panel, errorText } from "@/components/page/Page";
import { STATE_META, WorkSessionActions } from "@/components/work-session/WorkSessionActions";
import { useWorkSession } from "@/components/work-session/useWorkSession";
import { formatDuration } from "@/lib/formatDuration";
import { TASK_STATUS_META, isClosedStatus } from "@/lib/taskStatus";
import { cn } from "@/lib/utils";
import { dueLabel } from "@/services/companyTasks";
import { isDueToday, useMyTasks, type MyTask } from "@/services/myTasks";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser } from "@/store/authSlice";
import { useQuickCreate } from "@/store/quickCreateStore";
import type { WorkSession } from "@/types/session";
import { hasPermission } from "@/utils/permission-utils";
import { getMyActivity, getMyHours } from "./dashboardApi";

const DAY_GOAL_HOURS = 8;
const TASK_LIMIT = 7;
const TASKS_PATH = "/app/tasks";
const linkClass = "rounded-sm text-left font-medium hover:text-brand-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The employee's own day: work session, tasks and hours. */
export default function Dashboard({ onCheckOut }: { onCheckOut?: () => void }) {
  const navigate = useNavigate();
  const user = useAppSelector(selectAuthUser);
  const createTask = useQuickCreate((state) => state.open);
  const canCreate = hasPermission("taskmanagement", "create", user?.roleContext ?? null);
  const query = useMyTasks();

  return (
    <Page>
      <PageHeader
        title="My dashboard"
        description={format(new Date(), "EEEE d MMMM")}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/app/board")}>Open board</Button>
            {canCreate && <Button onClick={() => createTask("task")}>New task</Button>}
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <WorkDay onCheckOut={onCheckOut} />
        <NeedsAttention tasks={query.tasks} error={query.error} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <OpenTasks tasks={query.tasks} error={query.error} onRetry={() => void query.refetch()} />
        <Hours />
      </div>
      <Activity />
    </Page>
  );
}

/** Work and breaks since check-in, as blocks on the day. */
function dayBlocks(session: WorkSession, now: Date): RibbonBlock[] {
  const time = (from: Date, to: Date) => `${format(from, "h:mm aaa")} to ${format(to, "h:mm aaa")}`;
  const breaks = [...session.breaks, ...session.lunches].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  const blocks: RibbonBlock[] = [];
  let from = session.checkInTime;
  for (const item of breaks) {
    const end = item.endTime ?? now;
    if (item.startTime > from) blocks.push({ start: from, end: item.startTime, onTask: true, label: `Working, ${time(from, item.startTime)}` });
    blocks.push({ start: item.startTime, end, onTask: false, label: `${item.type === "lunch" ? "Lunch" : "Break"}, ${time(item.startTime, end)}` });
    from = end;
  }
  if (now > from) blocks.push({ start: from, end: now, onTask: true, label: `Working, ${time(from, now)}` });
  return blocks;
}

function WorkDay({ onCheckOut }: { onCheckOut?: () => void }) {
  const navigate = useNavigate();
  const session = useWorkSession(onCheckOut);
  const { current, currentState, activeTimer } = session;
  // The session ticks every second, which redraws this panel; that also keeps "now" right.
  const now = new Date();
  const hours = session.workingMs / 3_600_000;
  const onBreak = currentState === "break" || currentState === "lunch";

  if (!current) {
    return (
      <Panel title="Your work session">
        {!session.isReady ? (
          <div className="px-[18px] pb-5"><Skeleton className="h-32 w-full" /></div>
        ) : session.syncError ? (
          <Message title="Your work session could not be loaded" description={errorText(session.syncError)} action={{ label: "Try again", onClick: () => void session.syncWithServer() }} />
        ) : (
          <div className="flex flex-col items-start gap-4 px-[18px] pb-5 pt-1.5">
            <div>
              <p className="text-2xl font-semibold leading-8">You are not checked in</p>
              <p className="text-sm text-muted-foreground">Your hours count from the moment you check in.</p>
            </div>
            <WorkSessionActions session={session} />
          </div>
        )}
      </Panel>
    );
  }

  const blocks = dayBlocks(current, now);
  // A night shift shows the day it started on.
  const axis = dayAxis(current.checkInTime, blocks);
  const facts = [
    { label: "Checked in", value: format(current.checkInTime, "h:mm aaa") },
    { label: "Breaks", value: formatDuration((session.totalBreakMs + (currentState === "break" ? session.breakMs : 0)) / 1000) },
    { label: "Lunch", value: formatDuration((session.totalLunchMs + (currentState === "lunch" ? session.breakMs : 0)) / 1000) },
  ];

  return (
    <Panel
      title="Your work session"
      aside={<span className="flex items-center gap-2 text-sm"><Dot className={STATE_META[currentState].dot} />{STATE_META[currentState].label}{onBreak && ` for ${formatDuration(session.breakMs / 1000)}`}</span>}
    >
      <div className="flex flex-1 flex-col gap-5 px-[18px] pb-5 pt-1.5">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <p className="text-[28px] font-semibold leading-9 tabular-nums">{formatDuration(session.workingMs / 1000)}</p>
            <p className="text-sm text-muted-foreground">
              {hours >= DAY_GOAL_HOURS ? `worked, past the ${DAY_GOAL_HOURS} hour day` : `worked of an ${DAY_GOAL_HOURS} hour day`}
            </p>
          </div>
          <dl className="flex gap-6 text-sm">
            {facts.map((fact) => (
              <div key={fact.label}><dt className="text-muted-foreground">{fact.label}</dt><dd className="font-medium tabular-nums">{fact.value}</dd></div>
            ))}
          </dl>
        </div>

        <div>
          <RibbonScale axis={axis} />
          <DayRibbon axis={axis} blocks={blocks} now={now} />
          <div className="mt-3 flex gap-4">
            <LegendItem className="bg-brand">Working</LegendItem>
            <LegendItem className="bg-warning">Break or lunch</LegendItem>
          </div>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="min-w-0 text-sm">
            {activeTimer ? (
              <>
                <span className="text-muted-foreground">Timer running on </span>
                <button type="button" className={linkClass} onClick={() => navigate(`${TASKS_PATH}/${activeTimer.taskId}`)}>{activeTimer.taskTitle}</button>
              </>
            ) : (
              <span className="text-muted-foreground">{onBreak ? "Task timers are paused during a break." : "No task timer is running. Open a task to start one."}</span>
            )}
          </p>
          <WorkSessionActions session={session} />
        </div>
      </div>
    </Panel>
  );
}

function NeedsAttention({ tasks, error }: { tasks?: MyTask[]; error: unknown }) {
  const navigate = useNavigate();
  const items = [
    { label: "Overdue", note: "Past their due date", count: tasks?.filter((task) => task.overdue).length, status: "overdue", urgent: true },
    { label: "Due today", note: "To finish before you leave", count: tasks?.filter((task) => isDueToday(task)).length, status: "today" },
    { label: "Sent back for rework", note: "Reviewed, needs changes", count: tasks?.filter((task) => task.status === "re-work").length, status: "re-work" },
    { label: "In review", note: "Waiting for approval", count: tasks?.filter((task) => task.status === "on-review").length, status: "on-review" },
  ];
  return (
    <Panel title="Needs attention">
      <ul className="px-[18px]">
        {items.map((item) => (
          <li key={item.label} className="border-b last:border-b-0">
            <button
              type="button"
              onClick={() => navigate(`${TASKS_PATH}?status=${item.status}`)}
              className="group flex w-full items-baseline gap-3 rounded-sm py-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className={cn("min-w-7 text-xl font-semibold leading-6", item.urgent && item.count ? "text-destructive" : !item.count && "text-muted-foreground")}>{item.count ?? "–"}</span>
              <span>
                <span className="block font-medium group-hover:text-brand-ink group-hover:underline">{item.label}</span>
                <span className="block text-muted-foreground">{item.note}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!!error && <p className="px-[18px] pb-4 pt-1 text-sm text-muted-foreground">Tasks could not be loaded.</p>}
    </Panel>
  );
}

function OpenTasks({ tasks, error, onRetry }: { tasks?: MyTask[]; error: unknown; onRetry: () => void }) {
  const navigate = useNavigate();
  const open = tasks?.filter((task) => !isClosedStatus(task.status));

  return (
    <Panel
      title={open ? `${open.length} open ${open.length === 1 ? "task" : "tasks"}` : "Open tasks"}
      aside={<Button variant="ghost" size="sm" className="-mr-2 px-2 text-sm" onClick={() => navigate(TASKS_PATH)}>See all</Button>}
    >
      {error ? (
        <Message title="Your tasks could not be loaded" description={errorText(error)} action={{ label: "Try again", onClick: onRetry }} />
      ) : !open ? (
        <div className="px-[18px] pb-5"><Skeleton className="h-52 w-full" /></div>
      ) : open.length === 0 ? (
        <Message title="Nothing open" description="Tasks assigned to you appear here, soonest due first." />
      ) : (
        <ul className="px-[18px] pb-2">
          {open.slice(0, TASK_LIMIT).map((task) => (
            <li key={task.taskId} className="flex items-center gap-3 border-b py-2.5 text-sm last:border-b-0">
              <span title={TASK_STATUS_META[task.status].label}><Dot className={TASK_STATUS_META[task.status].dot} /><span className="sr-only">{TASK_STATUS_META[task.status].label}</span></span>
              <div className="min-w-0 flex-1">
                <button type="button" className={cn(linkClass, "block max-w-full truncate")} onClick={() => navigate(`${TASKS_PATH}/${task.taskId}`)}>{task.title}</button>
                <span className="block truncate text-muted-foreground">{TASK_STATUS_META[task.status].label}{task.projectName && ` in ${task.projectName}`}</span>
              </div>
              <span className={cn("shrink-0", task.overdue ? "text-destructive" : "text-muted-foreground")}>{dueLabel(task)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const chartConfig = {
  workedHours: { label: "Checked in", color: "var(--neutral-mark)" },
  taskHours: { label: "On tasks", color: "var(--brand)" },
} satisfies ChartConfig;

function Hours() {
  const [days, setDays] = useState("7");
  const [today, setToday] = useState(() => format(new Date(), "yyyy-MM-dd"));
  useEffect(() => {
    const timer = setInterval(() => setToday(format(new Date(), "yyyy-MM-dd")), 60 * 1000);
    return () => clearInterval(timer);
  }, []);
  const from = format(subDays(new Date(`${today}T00:00:00`), Number(days) - 1), "yyyy-MM-dd");
  const userId = useAppSelector(selectAuthUser)?.userId;
  const query = useQuery(["my-hours", userId, from, today], () => getMyHours(from, today), { staleTime: 60 * 1000, refetchInterval: 5 * 60 * 1000, keepPreviousData: true });
  const points = useMemo(
    () => (query.data ?? []).map((row) => ({ ...row, label: format(new Date(`${row.day}T00:00:00`), days === "7" ? "EEE d" : "d MMM") })),
    [query.data, days]
  );
  const total = (key: "workedHours" | "taskHours" | "completed") => points.reduce((sum, point) => sum + point[key], 0);
  const completed = total("completed");

  return (
    <Panel
      title="Your hours"
      aside={
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger className="h-8 w-36 shadow-none" aria-label="Period"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
          </SelectContent>
        </Select>
      }
    >
      <div className="px-[18px] pb-4">
        {query.error ? (
          <Message title="Your hours could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        ) : query.isLoading ? (
          <Skeleton className="mt-2 h-60 w-full" />
        ) : (
          <>
            <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
              <LegendItem className="bg-neutral-mark">Checked in {formatDuration(total("workedHours") * 3600)}</LegendItem>
              <LegendItem className="bg-brand">On tasks {formatDuration(total("taskHours") * 3600)}</LegendItem>
            </div>
            <ChartContainer config={chartConfig} className="aspect-auto h-[240px] w-full">
              <BarChart accessibilityLayer data={points} barGap={2} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tickCount={5} tickFormatter={(value) => `${value}h`} />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, name) => (
                        <span className="flex w-full items-center justify-between gap-4">
                          <span className="flex items-center gap-1.5 text-muted-foreground">
                            <span aria-hidden className={cn("h-2.5 w-2.5 rounded-[2px]", name === "taskHours" ? "bg-brand" : "bg-neutral-mark")} />
                            {chartConfig[name as keyof typeof chartConfig]?.label}
                          </span>
                          <span className="font-medium tabular-nums">{formatDuration(Number(value) * 3600)}</span>
                        </span>
                      )}
                    />
                  }
                />
                <Bar dataKey="workedHours" fill="var(--color-workedHours)" radius={[4, 4, 0, 0]} maxBarSize={16} isAnimationActive={false} />
                <Bar dataKey="taskHours" fill="var(--color-taskHours)" radius={[4, 4, 0, 0]} maxBarSize={16} isAnimationActive={false} />
              </BarChart>
            </ChartContainer>
            <p className="mt-2 text-sm text-muted-foreground">
              {completed === 0 ? "No tasks completed" : `${completed} ${completed === 1 ? "task" : "tasks"} completed`} in this period. Breaks are not counted.
            </p>
          </>
        )}
      </div>
    </Panel>
  );
}

const timeText = (at: Date) => `${isToday(at) ? "Today" : isYesterday(at) ? "Yesterday" : format(at, "d MMM yyyy")}, ${format(at, "h:mm aaa")}`;

function Activity() {
  const navigate = useNavigate();
  const userId = useAppSelector(selectAuthUser)?.userId;
  const query = useQuery(["my-activity", userId], () => getMyActivity(10), { staleTime: 30 * 1000 });
  return (
    <Panel title="Your recent activity">
      {query.error ? (
        <Message title="Activity could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
      ) : query.isLoading ? (
        <div className="px-[18px] pb-5"><Skeleton className="h-40 w-full" /></div>
      ) : !query.data?.length ? (
        <Message title="No activity yet" description="Timers, status changes and comments you make are listed here." />
      ) : (
        <ul className="px-[18px] pb-2">
          {query.data.map((item) => (
            <li key={item.id} className="flex flex-col gap-x-4 border-b py-2.5 text-sm last:border-b-0 sm:flex-row sm:items-baseline">
              <time dateTime={item.at.toISOString()} className="shrink-0 text-muted-foreground sm:w-44">{timeText(item.at)}</time>
              <span className="min-w-0 break-words sm:flex-1">{item.text}</span>
              {item.taskId && item.taskTitle && (
                <button type="button" className={cn(linkClass, "max-w-full truncate sm:max-w-[40%]")} onClick={() => navigate(`${TASKS_PATH}/${item.taskId}`)}>{item.taskTitle}</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
