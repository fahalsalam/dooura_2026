import { useMemo, useState, type ReactNode } from "react";
import { useInfiniteQuery, useQuery } from "react-query";
import { useSearchParams } from "react-router-dom";
import { addDays, format, isToday, isValid, parseISO } from "date-fns";
import { AppWindow, BarChart3, Camera, CheckCircle2, ChevronLeft, ChevronRight, Clock, Coffee, FileText, Globe, History, MoonStar, Target, type LucideIcon } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RibbonScale, dayAxis, type DayAxis } from "@/components/page/DayRibbon";
import { Dot, LegendItem, Message, Page, PageHeader, Panel, errorText } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { cn } from "@/lib/utils";
import { IconChip, PersonAvatar, type Tone } from "@/pages/AdminDashboard/components/CompanyDashboardPanels";
import { agentAdminApi } from "@/services/agentAdmin";
import {
  EMPLOYEE_SCREENSHOT_PAGE,
  getEmployeeActivity,
  getEmployeeScreenshots,
  type EmployeeActivity,
  type LocalRange,
  type Rating,
  type TimelineBlock,
  type TimelineKind,
} from "@/services/employeeActivity";
import { TEAM_DAY_KEY, getTeamDay } from "@/services/taskActivity";
import { AgentScreenshotImage } from "./AgentScreenshotImage";

type Period = "day" | "7d" | "30d";
const PERIODS: { value: Period; label: string }[] = [
  { value: "day", label: "One day" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];
const dayKey = (date: Date) => format(date, "yyyy-MM-dd");
export const share = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

export const RATING: Record<Rating, { label: string; bar: string; text: string }> = {
  2: { label: "Productive", bar: "bg-success", text: "text-success" },
  1: { label: "Neutral", bar: "bg-neutral-mark", text: "text-muted-foreground" },
  0: { label: "Unproductive", bar: "bg-destructive", text: "text-destructive" },
};

export default function EmployeeActivityPage() {
  const [search, setSearch] = useSearchParams();
  const today = dayKey(new Date());
  const period = (PERIODS.find((entry) => entry.value === search.get("period"))?.value ?? "day") as Period;
  const dayParam = search.get("day");
  const day = dayParam && isValid(parseISO(dayParam)) && dayParam <= today ? dayParam : today;
  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(search);
    for (const [key, value] of Object.entries(changes)) next.set(key, value);
    setSearch(next, { replace: true });
  };

  // Employees, then Windows logins that are not linked to anyone yet.
  const team = useQuery([TEAM_DAY_KEY, today], () => getTeamDay(today), { staleTime: 60 * 1000 });
  const unlinked = useQuery(["company-dashboard", "unlinked-logins"], () => agentAdminApi.getMappings(true), { staleTime: 5 * 60 * 1000 });
  const people = useMemo(() => {
    const employees = (team.data ?? []).filter((entry) => entry.key.startsWith("u:")).map((entry) => ({ key: entry.key, name: entry.name }));
    const logins = (unlinked.data ?? []).map((entry) => ({ key: `l:${entry.windowsLogin}`, name: entry.windowsLogin }));
    return { employees: employees.sort((a, b) => a.name.localeCompare(b.name)), logins };
  }, [team.data, unlinked.data]);
  const all = [...people.employees, ...people.logins];
  const person = all.find((entry) => entry.key === search.get("person"))?.key ?? all[0]?.key ?? null;

  const range: LocalRange = useMemo(
    () => (period === "day" ? { from: day, to: day } : { from: dayKey(addDays(new Date(`${today}T00:00:00`), period === "7d" ? -6 : -29)), to: today }),
    [period, day, today]
  );
  const query = useQuery(["employee-activity", person, range.from, range.to], () => getEmployeeActivity(person as string, range), {
    enabled: !!person,
    keepPreviousData: true,
    staleTime: 60 * 1000,
    refetchInterval: range.to === today ? 2 * 60 * 1000 : false,
  });
  const shiftDay = (by: number) => set({ day: dayKey(addDays(new Date(`${day}T00:00:00`), by)) });

  return (
    <Page className="max-w-none">
      <PageHeader
        title="Employee activity"
        description="What the desktop agent recorded for one person: time, applications, websites and screenshots."
        actions={
          <>
            <Select value={person ?? ""} onValueChange={(value) => set({ person: value })} disabled={!all.length}>
              <SelectTrigger className="h-9 w-56 shadow-none" aria-label="Person"><SelectValue placeholder="Choose a person" /></SelectTrigger>
              <SelectContent>
                {people.employees.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Employees</SelectLabel>
                    {people.employees.map((entry) => <SelectItem key={entry.key} value={entry.key}>{entry.name}</SelectItem>)}
                  </SelectGroup>
                )}
                {people.logins.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Logins not linked to an employee</SelectLabel>
                    {people.logins.map((entry) => <SelectItem key={entry.key} value={entry.key}>{entry.name}</SelectItem>)}
                  </SelectGroup>
                )}
              </SelectContent>
            </Select>
            <Select value={period} onValueChange={(value) => set({ period: value })}>
              <SelectTrigger className="h-9 w-36 shadow-none" aria-label="Period"><SelectValue /></SelectTrigger>
              <SelectContent>{PERIODS.map((entry) => <SelectItem key={entry.value} value={entry.value}>{entry.label}</SelectItem>)}</SelectContent>
            </Select>
            {period === "day" && (
              <div className="flex items-center rounded-md border">
                <Button variant="ghost" size="icon" className="h-9 w-9 rounded-r-none" aria-label="Previous day" onClick={() => shiftDay(-1)}><ChevronLeft className="h-4 w-4" /></Button>
                <span className="min-w-28 px-1 text-center text-sm font-medium tabular-nums">{day === today ? "Today" : format(parseISO(day), "EEE d MMM")}</span>
                <Button variant="ghost" size="icon" className="h-9 w-9 rounded-l-none" aria-label="Next day" disabled={day >= today} onClick={() => shiftDay(1)}><ChevronRight className="h-4 w-4" /></Button>
              </div>
            )}
          </>
        }
      />

      {team.error ? (
        <Panel title="People"><Message title="People could not be loaded" description={errorText(team.error)} action={{ label: "Try again", onClick: () => void team.refetch() }} /></Panel>
      ) : !person ? (
        <Panel title="People">{team.isLoading ? <div className="p-[18px]"><Skeleton className="h-24 w-full" /></div> : <Message title="No one to show yet" description="People appear here once the desktop agent reports activity for them." />}</Panel>
      ) : query.error ? (
        <Panel title="Activity"><Message title="This person's activity could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} /></Panel>
      ) : !query.data ? (
        <div className="grid gap-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-64 w-full" /></div>
      ) : (
        <Detail data={query.data} person={person} range={range} singleDay={period === "day"} />
      )}
    </Page>
  );
}

function Detail({ data, person, range, singleDay }: { data: EmployeeActivity; person: string; range: LocalRange; singleDay: boolean }) {
  const s = data.summary;
  const active = s?.activeSeconds ?? 0;
  const empty = !s || (active === 0 && s.screenshots === 0);

  return (
    <>
      <Card className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg px-[18px] py-3.5 shadow-none">
        <div className="flex min-w-0 items-center gap-3">
          <PersonAvatar name={s?.name ?? "?"} className="h-11 w-11" />
          <div className="min-w-0">
            <p className="truncate text-base font-semibold">{s?.name ?? "Unknown"}</p>
            <p className="truncate text-xs text-muted-foreground">{s?.logins.length ? s.logins.join(", ") : "No Windows login linked"}</p>
          </div>
        </div>
        <Fact label="Device">{s?.devices.length ? s.devices.join(", ") : "–"}</Fact>
        <Fact label="First activity">{s?.firstAt ? format(s.firstAt, singleDay ? "h:mm aaa" : "d MMM, h:mm aaa") : "–"}</Fact>
        <Fact label="Last activity">{s?.lastAt ? format(s.lastAt, singleDay ? "h:mm aaa" : "d MMM, h:mm aaa") : "–"}</Fact>
        <Fact label="Applications used">{s?.apps ?? 0}</Fact>
      </Card>

      {empty ? (
        <Panel title="Activity"><Message title="Nothing was recorded in this period" description="Choose another day or a longer period." /></Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Stat icon={Clock} tone="sky" label="Active time" value={formatDuration(active)} note={singleDay ? undefined : `${formatDuration(active / Math.max(1, data.days.filter((d) => d.productiveHours + d.neutralHours + d.unproductiveHours > 0).length))} a day`} />
            <Stat icon={Target} tone="indigo" label="On a task" value={`${share(s.taskSeconds, active)}%`} note={formatDuration(s.taskSeconds)} />
            <Stat icon={CheckCircle2} tone="emerald" label="Productive" value={`${share(s.productiveSeconds, active)}%`} note={formatDuration(s.productiveSeconds)} />
            <Stat icon={Coffee} tone="amber" label="Idle" value={formatDuration(s.idleSeconds)} note="No keyboard or mouse" />
            <Stat icon={MoonStar} tone="slate" label="Away" value={formatDuration(s.awaySeconds)} note="Locked or screen off" />
            <Stat icon={Camera} tone="violet" label="Screenshots" value={s.screenshots} />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            {singleDay ? <DayTimeline blocks={data.timeline} day={range.from} /> : <Trend data={data} />}
            <ProductivitySplit data={data} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Applications data={data} />
            <Websites data={data} />
          </div>
          <Titles data={data} />
          <Screenshots person={person} range={range} total={s.screenshots} />
        </>
      )}
    </>
  );
}

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="truncate text-sm font-medium">{children}</p>
  </div>
);

export function Stat({ icon, tone, label, value, note }: { icon: LucideIcon; tone: Tone; label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <Card className="flex items-center gap-3 rounded-lg px-3.5 py-3 shadow-none">
      <IconChip icon={icon} tone={tone} className="h-9 w-9" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
        <p className="flex items-baseline gap-2">
          <span className="whitespace-nowrap text-xl font-semibold leading-7 tabular-nums">{value}</span>
          {note && <span className="truncate text-xs text-muted-foreground">{note}</span>}
        </p>
      </div>
    </Card>
  );
}

/* ---------- Day timeline ---------- */

const KIND: Record<TimelineKind, { label: string; className: string }> = {
  task: { label: "On a task", className: "bg-brand" },
  notask: { label: "No task running", className: "bg-warning" },
  idle: { label: "Idle", className: "bg-neutral-mark" },
  away: { label: "Away", className: "bg-foreground/25" },
};
const position = (axis: DayAxis, at: number) => Math.min(100, Math.max(0, ((at - axis.start) / (axis.end - axis.start)) * 100));

function DayTimeline({ blocks, day }: { blocks: TimelineBlock[]; day: string }) {
  const [tip, setTip] = useState("");
  const date = useMemo(() => new Date(`${day}T00:00:00`), [day]);
  const axis = useMemo(() => dayAxis(date, blocks), [date, blocks]);
  const now = new Date();
  const rows: { kinds: TimelineKind[]; label: string }[] = [
    { kinds: ["task", "notask"], label: "Working" },
    { kinds: ["idle", "away"], label: "Not working" },
  ];
  const describe = (block: TimelineBlock) =>
    `${format(block.start, "h:mm aaa")} to ${format(block.end, "h:mm aaa")}, ${KIND[block.kind].label.toLowerCase()}${block.kind === "task" && block.label ? `: ${block.label}` : ""} (${formatDuration(block.seconds)})`;
  // Longest stretches first, so the list under the bar reads as "the main things that happened".
  const tasks = useMemo(() => {
    const byTask = new Map<string, number>();
    for (const block of blocks) if (block.kind === "task") byTask.set(block.label ?? "Task", (byTask.get(block.label ?? "Task") ?? 0) + block.seconds);
    return Array.from(byTask, ([label, seconds]) => ({ label, seconds })).sort((a, b) => b.seconds - a.seconds).slice(0, 5);
  }, [blocks]);

  return (
    <Panel
      title="Day timeline"
      icon={<IconChip icon={History} tone="indigo" />}
      aside={<div className="flex flex-wrap gap-x-4 gap-y-1">{(Object.keys(KIND) as TimelineKind[]).map((kind) => <LegendItem key={kind} className={KIND[kind].className}>{KIND[kind].label}</LegendItem>)}</div>}
    >
      <div className="px-[18px] pb-4">
        {blocks.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">No work blocks were recorded on this day.</p>
        ) : (
          <>
            <p className="mb-2.5 min-h-5 truncate text-sm text-muted-foreground" aria-live="polite">{tip || "Point at a block to see what it was."}</p>
            <div className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
              <span />
              <RibbonScale axis={axis} />
              {rows.map((row) => (
                <div key={row.label} className="contents">
                  <span className="text-sm text-muted-foreground">{row.label}</span>
                  <div className="relative h-6 rounded-[3px] bg-track">
                    <div className="absolute inset-0 overflow-hidden rounded-[3px]">
                      {blocks.filter((block) => row.kinds.includes(block.kind)).map((block) => {
                        const left = position(axis, block.start.getTime());
                        return (
                          <div
                            key={`${block.kind}${block.start.getTime()}`}
                            title={describe(block)}
                            onMouseEnter={() => setTip(describe(block))}
                            className={cn("absolute inset-y-0 min-w-[2px] hover:brightness-110", KIND[block.kind].className)}
                            style={{ left: `${left}%`, width: `${position(axis, block.end.getTime()) - left}%` }}
                          />
                        );
                      })}
                    </div>
                    {isToday(date) && now.getTime() > axis.start && now.getTime() < axis.end && (
                      <div aria-hidden className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ left: `${position(axis, now.getTime())}%` }} />
                    )}
                  </div>
                </div>
              ))}
            </div>
            {tasks.length > 0 && (
              <ul className="mt-4 grid gap-x-6 gap-y-1.5 border-t pt-3 text-sm sm:grid-cols-2">
                {tasks.map((task) => (
                  <li key={task.label} className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2"><Dot className="bg-brand" /><span className="truncate">{task.label}</span></span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">{formatDuration(task.seconds)}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}

/* ---------- Trend over several days ---------- */

const trendConfig = {
  productiveHours: { label: "Productive", color: "var(--success)" },
  neutralHours: { label: "Neutral", color: "var(--neutral-mark)" },
  unproductiveHours: { label: "Unproductive", color: "var(--destructive)" },
} satisfies ChartConfig;

export function Trend({ data }: { data: Pick<EmployeeActivity, "days"> }) {
  return (
    <Panel title="Active time by day" icon={<IconChip icon={BarChart3} tone="sky" />}>
      <div className="px-[18px] pb-4">
        <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
          <LegendItem className="bg-success">Productive</LegendItem>
          <LegendItem className="bg-neutral-mark">Neutral</LegendItem>
          <LegendItem className="bg-destructive">Unproductive</LegendItem>
        </div>
        <ChartContainer config={trendConfig} className="aspect-auto h-[220px] w-full">
          <BarChart accessibilityLayer data={data.days} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={12} />
            <YAxis tickLine={false} axisLine={false} tickCount={4} tickFormatter={(hours: number) => `${Math.round(hours * 10) / 10}h`} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name) => (
                    <span className="flex w-full items-center gap-2">
                      <span aria-hidden className="h-2.5 w-2.5 rounded-[2px]" style={{ background: `var(--color-${name})` }} />
                      <span className="text-muted-foreground">{trendConfig[name as keyof typeof trendConfig]?.label}</span>
                      <span className="ml-auto pl-3 font-medium tabular-nums">{formatDuration(Number(value) * 3600)}</span>
                    </span>
                  )}
                />
              }
            />
            <Bar dataKey="productiveHours" stackId="a" fill="var(--color-productiveHours)" stroke="var(--card)" strokeWidth={1} maxBarSize={28} isAnimationActive={false} />
            <Bar dataKey="neutralHours" stackId="a" fill="var(--color-neutralHours)" stroke="var(--card)" strokeWidth={1} maxBarSize={28} isAnimationActive={false} />
            <Bar dataKey="unproductiveHours" stackId="a" fill="var(--color-unproductiveHours)" stroke="var(--card)" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          </BarChart>
        </ChartContainer>
      </div>
    </Panel>
  );
}

/* ---------- Productivity ---------- */

function ProductivitySplit({ data }: { data: EmployeeActivity }) {
  const s = data.summary!;
  const parts: { rating: Rating; seconds: number }[] = [
    { rating: 2, seconds: s.productiveSeconds },
    { rating: 1, seconds: s.neutralSeconds },
    { rating: 0, seconds: s.unproductiveSeconds },
  ];
  const categories = useMemo(() => {
    const byName = new Map<string, { name: string; color: string; seconds: number }>();
    for (const app of data.apps) {
      const entry = byName.get(app.category) ?? { name: app.category, color: app.color, seconds: 0 };
      byName.set(app.category, entry);
      entry.seconds += app.activeSeconds;
    }
    return Array.from(byName.values()).sort((a, b) => b.seconds - a.seconds).slice(0, 5);
  }, [data.apps]);

  return (
    <Panel title="Productivity" icon={<IconChip icon={Target} tone="emerald" />}>
      <div className="px-[18px] pb-4">
        <p className="text-3xl font-semibold tabular-nums">{share(s.productiveSeconds, s.activeSeconds)}%</p>
        <p className="text-sm text-muted-foreground">of active time was in productive applications</p>
        <div className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={parts.map((part) => `${RATING[part.rating].label} ${share(part.seconds, s.activeSeconds)}%`).join(", ")}>
          {parts.filter((part) => part.seconds > 0).map((part) => <span key={part.rating} className={cn("h-full", RATING[part.rating].bar)} style={{ flexGrow: part.seconds }} />)}
        </div>
        <ul className="mt-3 space-y-1.5 text-sm">
          {parts.map((part) => (
            <li key={part.rating} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2"><Dot className={RATING[part.rating].bar} />{RATING[part.rating].label}</span>
              <span className="tabular-nums text-muted-foreground">{formatDuration(part.seconds)} · {share(part.seconds, s.activeSeconds)}%</span>
            </li>
          ))}
        </ul>
        {categories.length > 0 && (
          <>
            <p className="mb-1.5 mt-4 border-t pt-3 text-sm font-medium">Top categories</p>
            <ul className="space-y-1.5 text-sm">
              {categories.map((category) => (
                <li key={category.name} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: category.color }} />
                    <span className="truncate">{category.name}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{formatDuration(category.seconds)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Panel>
  );
}

export const RatingBadge = ({ rating, category }: { rating: Rating; category: string }) => (
  <Badge variant="outline" className={cn("whitespace-nowrap font-normal shadow-none", RATING[rating].text)} title={RATING[rating].label}>
    <Dot className={cn("mr-1.5", RATING[rating].bar)} />
    {category}
  </Badge>
);

/* ---------- Applications, websites, windows ---------- */

export function Applications({ data }: { data: Pick<EmployeeActivity, "apps"> }) {
  const max = data.apps[0]?.activeSeconds || 1;
  return (
    <Panel title="Applications" icon={<IconChip icon={AppWindow} tone="violet" />} aside={<span className="text-sm text-muted-foreground">By active time</span>}>
      {data.apps.length === 0 ? (
        <p className="px-[18px] pb-5 pt-2 text-sm text-muted-foreground">No application use was recorded.</p>
      ) : (
        <ul className="px-[18px] pb-3">
          {data.apps.map((app) => (
            <li key={app.name} className="flex items-center gap-3 border-b py-2.5 last:border-b-0">
              {app.icon ? (
                <img src={app.icon} alt="" width={28} height={28} className="h-7 w-7 shrink-0 object-contain" />
              ) : (
                <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted text-[11px] font-semibold text-muted-foreground">{app.name.slice(0, 2).toUpperCase()}</span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate font-medium" title={app.name}>{app.name}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{formatDuration(app.activeSeconds)}</span>
                </div>
                <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
                  <span className={cn("block h-full rounded-full", RATING[app.rating].bar)} style={{ width: `${Math.max(2, (app.activeSeconds / max) * 100)}%` }} />
                </span>
              </div>
              <RatingBadge rating={app.rating} category={app.category} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function Websites({ data }: { data: Pick<EmployeeActivity, "sites"> }) {
  return (
    <Panel title="Websites" icon={<IconChip icon={Globe} tone="cyan" />} aside={<span className="text-sm text-muted-foreground">By visits</span>}>
      {data.sites.length === 0 ? (
        <p className="px-[18px] pb-5 pt-2 text-sm text-muted-foreground">No website visits were recorded.</p>
      ) : (
        <Table className="min-w-[440px]">
          <TableHeader>
            <TableRow>
              <TableHead className="pl-[18px]">Website</TableHead>
              <TableHead className="text-right">Visits</TableHead>
              <TableHead className="text-right">Pages</TableHead>
              <TableHead>Last visit</TableHead>
              <TableHead className="pr-[18px]">Category</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.sites.map((site) => (
              <TableRow key={site.domain}>
                <TableCell className="max-w-0 truncate pl-[18px] font-medium" title={site.domain}>{site.domain}</TableCell>
                <TableCell className="text-right tabular-nums">{site.visits}</TableCell>
                <TableCell className="text-right tabular-nums">{site.pages}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{site.lastVisitAt ? format(site.lastVisitAt, "d MMM, h:mm aaa") : "–"}</TableCell>
                <TableCell className="pr-[18px]"><RatingBadge rating={site.rating} category={site.category} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}

function Titles({ data }: { data: EmployeeActivity }) {
  if (data.titles.length === 0) return null;
  return (
    <Panel title="Windows and documents" icon={<IconChip icon={FileText} tone="orange" />} aside={<span className="text-sm text-muted-foreground">Where the most time went</span>}>
      <Table className="min-w-[480px]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[22%] pl-[18px]">Application</TableHead>
            <TableHead>Window title</TableHead>
            <TableHead className="pr-[18px] text-right">Active time</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.titles.map((row) => (
            <TableRow key={`${row.app}|${row.title}`}>
              <TableCell className="pl-[18px] font-medium">{row.app}</TableCell>
              <TableCell className="max-w-0 truncate text-muted-foreground" title={row.title}>{row.title}</TableCell>
              <TableCell className="whitespace-nowrap pr-[18px] text-right tabular-nums">{formatDuration(row.activeSeconds)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}

/* ---------- Screenshots ---------- */

function Screenshots({ person, range, total }: { person: string; range: LocalRange; total: number }) {
  const query = useInfiniteQuery(
    ["employee-screenshots", person, range.from, range.to],
    ({ pageParam = 1 }) => getEmployeeScreenshots(person, range, pageParam as number),
    { getNextPageParam: (last, pages) => (last.length === EMPLOYEE_SCREENSHOT_PAGE ? pages.length + 1 : undefined), staleTime: 60 * 1000 }
  );
  const shots = query.data?.pages.flat() ?? [];

  return (
    <Panel title="Screenshots" icon={<IconChip icon={Camera} tone="violet" />} aside={<span className="text-sm text-muted-foreground">{total} in this period, newest first</span>}>
      <div className="px-[18px] pb-4">
        {query.error ? (
          <Message title="Screenshots could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        ) : query.isLoading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="aspect-video w-full" />)}</div>
        ) : shots.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">No screenshots were taken in this period.</p>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
              {shots.map((shot) => {
                const taken = shot.takenAt ? new Date(/(Z|[+-]\d{2}:?\d{2})$/i.test(shot.takenAt) ? shot.takenAt : `${shot.takenAt}Z`) : null;
                const when = taken && isValid(taken) ? format(taken, "d MMM, h:mm aaa") : "Unknown time";
                return (
                  <li key={shot.screenshotId} className="min-w-0">
                    {shot.hasImage ? (
                      <AgentScreenshotImage screenshotId={shot.screenshotId} alt={shot.windowCaption || "Screenshot"} caption={when} />
                    ) : (
                      <div className="flex aspect-video items-center justify-center rounded-md border bg-muted text-[11px] text-muted-foreground">Not uploaded yet</div>
                    )}
                    <p className="mt-1 truncate text-xs font-medium">{when}</p>
                    <p className="truncate text-xs text-muted-foreground" title={shot.windowCaption ?? ""}>{shot.windowCaption || "No window title"}</p>
                  </li>
                );
              })}
            </ul>
            {query.hasNextPage && (
              <Button variant="outline" size="sm" className="mt-4 text-sm" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
                {query.isFetchingNextPage ? "Loading…" : "Show more"}
              </Button>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}
