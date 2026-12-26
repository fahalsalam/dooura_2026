import { useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "react-query";
import { Link, useSearchParams } from "react-router-dom";
import { addDays, format } from "date-fns";
import { BarChart3, Clock, Coffee, Hourglass, MoonStar, Percent, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dot, LegendItem, Message, Page, PageHeader, Panel, errorText } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { cn } from "@/lib/utils";
import { IconChip, PersonAvatar } from "@/pages/AdminDashboard/components/CompanyDashboardPanels";
import { IDLE_PERIOD_PAGE, getIdlePeriods, getIdleReport, type IdlePerson, type IdleReport, type LocalRange } from "@/services/employeeActivity";
import { Stat, share } from "./EmployeeActivityPage";

const PERIODS = [
  { value: "today", label: "Today", days: 1 },
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
];
/** How long a pause must last before it counts. Most pauses the agent records are only a minute or two. */
const THRESHOLDS = [
  { value: "60", label: "1 minute or more" },
  { value: "300", label: "5 minutes or more" },
  { value: "600", label: "10 minutes or more" },
  { value: "900", label: "15 minutes or more" },
  { value: "1800", label: "30 minutes or more" },
];
const DEFAULT_THRESHOLD = "300";
const EMPLOYEE_PATH = "/app/reports/employee-activity";
const KIND = {
  active: { label: "Active", bar: "bg-brand" },
  idle: { label: "Idle", bar: "bg-warning" },
  away: { label: "Away", bar: "bg-neutral-mark" },
} as const;
const dayKey = (date: Date) => format(date, "yyyy-MM-dd");

export default function IdleTimePage() {
  const [search, setSearch] = useSearchParams();
  const period = PERIODS.find((entry) => entry.value === search.get("period")) ?? PERIODS[1];
  const threshold = THRESHOLDS.find((entry) => entry.value === search.get("min")) ?? THRESHOLDS.find((entry) => entry.value === DEFAULT_THRESHOLD)!;
  const minSeconds = Number(threshold.value);
  const [selected, setSelected] = useState<string | null>(null);
  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(search);
    for (const [key, value] of Object.entries(changes)) next.set(key, value);
    setSearch(next, { replace: true });
  };

  const today = dayKey(new Date());
  const range: LocalRange = useMemo(
    () => ({ from: dayKey(addDays(new Date(`${today}T00:00:00`), -(period.days - 1))), to: today }),
    [period.days, today]
  );
  const query = useQuery(["agent-idle", range.from, range.to, minSeconds], () => getIdleReport(range, minSeconds), { keepPreviousData: true, staleTime: 60 * 1000 });

  return (
    <Page className="max-w-none">
      <PageHeader
        title="Idle time"
        description="When people were at their PC but not using it, or away from it, during their working day."
        actions={
          <>
            <Select value={threshold.value} onValueChange={(value) => set({ min: value })}>
              <SelectTrigger className="h-9 w-48 shadow-none" aria-label="Count pauses of"><SelectValue /></SelectTrigger>
              <SelectContent>{THRESHOLDS.map((entry) => <SelectItem key={entry.value} value={entry.value}>{entry.label}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={period.value} onValueChange={(value) => set({ period: value })}>
              <SelectTrigger className="h-9 w-40 shadow-none" aria-label="Period"><SelectValue /></SelectTrigger>
              <SelectContent>{PERIODS.map((entry) => <SelectItem key={entry.value} value={entry.value}>{entry.label}</SelectItem>)}</SelectContent>
            </Select>
          </>
        }
      />
      {query.error ? (
        <Panel title="Idle time"><Message title="Idle time could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} /></Panel>
      ) : !query.data ? (
        <div className="grid gap-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-72 w-full" /></div>
      ) : (
        <Report data={query.data} single={period.days === 1} threshold={threshold.label.toLowerCase()} onOpen={setSelected} />
      )}
      <PeriodsSheet
        person={query.data?.people.find((person) => person.key === selected)}
        range={range}
        minSeconds={minSeconds}
        period={period.value}
        onClose={() => setSelected(null)}
      />
    </Page>
  );
}

interface Totals {
  activeSeconds: number;
  idleSeconds: number;
  awaySeconds: number;
}
/** Idle as a share of the time someone was at their PC (active plus idle). Away time is not at the PC. */
const idleShare = (totals: Totals) => share(totals.idleSeconds, totals.activeSeconds + totals.idleSeconds);

function Report({ data, single, threshold, onOpen }: { data: IdleReport; single: boolean; threshold: string; onOpen: (key: string) => void }) {
  const total = data.people.reduce<Totals>(
    (sum, person) => ({ activeSeconds: sum.activeSeconds + person.activeSeconds, idleSeconds: sum.idleSeconds + person.idleSeconds, awaySeconds: sum.awaySeconds + person.awaySeconds }),
    { activeSeconds: 0, idleSeconds: 0, awaySeconds: 0 }
  );
  if (data.people.length === 0) {
    return (
      <Panel title="Idle time">
        <Message title="No activity was recorded in this period" description="Idle time is measured inside each person's working day, so it appears once the desktop agent reports activity. Try a longer period." />
      </Panel>
    );
  }
  const longest = data.people.reduce<IdlePerson | null>((max, person) => (person.longestSeconds > (max?.longestSeconds ?? 0) ? person : max), null);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat icon={Coffee} tone="amber" label="Idle time" value={formatDuration(total.idleSeconds)} note="At the PC, not using it" />
        <Stat icon={MoonStar} tone="slate" label="Away time" value={formatDuration(total.awaySeconds)} note="Locked or screen off" />
        <Stat icon={Percent} tone="rose" label="Idle share" value={`${idleShare(total)}%`} note="Of time at the PC" />
        <Stat icon={Hourglass} tone="violet" label="Longest pause" value={longest ? formatDuration(longest.longestSeconds) : "–"} note={longest?.name} />
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg border bg-card px-4 py-3 text-sm">
        <LegendItem className={KIND.active.bar}>Active: using the keyboard or mouse</LegendItem>
        <LegendItem className={KIND.idle.bar}>Idle: at the PC, no keyboard or mouse</LegendItem>
        <LegendItem className={KIND.away.bar}>Away: locked, signed out or screen off</LegendItem>
        <span className="text-muted-foreground">Counting pauses of {threshold}, between each person's first and last activity of the day.</span>
      </div>

      {single ? <DaySplit total={total} /> : <DayChart data={data} />}
      <PeopleTable people={data.people} onOpen={onOpen} />
    </>
  );
}

/** Active, idle and away as one bar. Segments keep a 2px gap so they read apart without colour. */
function SplitBar({ totals, className }: { totals: Totals; className?: string }) {
  const parts = [
    { kind: "active" as const, seconds: totals.activeSeconds },
    { kind: "idle" as const, seconds: totals.idleSeconds },
    { kind: "away" as const, seconds: totals.awaySeconds },
  ];
  const whole = parts.reduce((sum, part) => sum + part.seconds, 0);
  const label = parts.map((part) => `${KIND[part.kind].label} ${formatDuration(part.seconds)}`).join(", ");
  return (
    <span role="img" aria-label={label} title={label} className={cn("flex h-2 w-full gap-0.5 overflow-hidden rounded-full", className)}>
      {whole === 0 ? (
        <span className="h-full w-full bg-track" />
      ) : (
        parts.filter((part) => part.seconds > 0).map((part) => (
          <span key={part.kind} className={cn("h-full min-w-[3px]", KIND[part.kind].bar)} style={{ flexGrow: part.seconds, flexBasis: 0 }} />
        ))
      )}
    </span>
  );
}

function DaySplit({ total }: { total: Totals }) {
  const whole = total.activeSeconds + total.idleSeconds + total.awaySeconds;
  const parts = [
    { kind: "active" as const, seconds: total.activeSeconds },
    { kind: "idle" as const, seconds: total.idleSeconds },
    { kind: "away" as const, seconds: total.awaySeconds },
  ];
  return (
    <Panel title="Today, across the company" icon={<IconChip icon={Clock} tone="sky" />}>
      <div className="space-y-5 px-[18px] pb-5 pt-2">
        <SplitBar totals={total} className="h-4" />
        <dl className="grid grid-cols-3 gap-3">
          {parts.map((part) => (
            <div key={part.kind}>
              <dt><LegendItem className={KIND[part.kind].bar}>{KIND[part.kind].label}</LegendItem></dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{formatDuration(part.seconds)}</dd>
              <dd className="text-sm tabular-nums text-muted-foreground">{share(part.seconds, whole)}%</dd>
            </div>
          ))}
        </dl>
      </div>
    </Panel>
  );
}

const chartConfig = {
  activeHours: { label: "Active", color: "var(--brand)" },
  idleHours: { label: "Idle", color: "var(--warning)" },
  awayHours: { label: "Away", color: "var(--neutral-mark)" },
} satisfies ChartConfig;

function DayChart({ data }: { data: IdleReport }) {
  return (
    <Panel title="By day" icon={<IconChip icon={BarChart3} tone="sky" />}>
      <div className="px-[18px] pb-4">
        <ChartContainer config={chartConfig} className="aspect-auto h-[240px] w-full">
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
                      <span className="text-muted-foreground">{chartConfig[name as keyof typeof chartConfig]?.label}</span>
                      <span className="ml-auto pl-3 font-medium tabular-nums">{formatDuration(Number(value) * 3600)}</span>
                    </span>
                  )}
                />
              }
            />
            <Bar dataKey="activeHours" stackId="a" fill="var(--color-activeHours)" stroke="var(--card)" strokeWidth={1} maxBarSize={28} isAnimationActive={false} />
            <Bar dataKey="idleHours" stackId="a" fill="var(--color-idleHours)" stroke="var(--card)" strokeWidth={1} maxBarSize={28} isAnimationActive={false} />
            <Bar dataKey="awayHours" stackId="a" fill="var(--color-awayHours)" stroke="var(--card)" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          </BarChart>
        </ChartContainer>
      </div>
    </Panel>
  );
}

function PeopleTable({ people, onOpen }: { people: IdlePerson[]; onOpen: (key: string) => void }) {
  return (
    <Panel title="By person" icon={<IconChip icon={Users} tone="indigo" />} aside={<span className="text-sm text-muted-foreground">Most idle first. Select a person to see each pause.</span>}>
      <Table className="min-w-[900px]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[24%] pl-[18px]">Person</TableHead>
            <TableHead className="w-[22%]">Split</TableHead>
            <TableHead className="text-right">Active</TableHead>
            <TableHead className="text-right">Idle</TableHead>
            <TableHead className="text-right">Away</TableHead>
            <TableHead className="text-right">Idle share</TableHead>
            <TableHead className="text-right">Pauses</TableHead>
            <TableHead className="pr-[18px] text-right">Longest</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {people.map((person) => (
            <TableRow key={person.key}>
              <TableCell className="pl-[18px]">
                <button
                  type="button"
                  onClick={() => onOpen(person.key)}
                  title={`See ${person.name}'s pauses`}
                  className="group flex w-full min-w-0 items-center gap-2.5 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <PersonAvatar name={person.name} className="h-8 w-8" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium group-hover:text-brand-ink group-hover:underline">{person.name}</span>
                    {!person.linked && <span className="block truncate text-xs text-muted-foreground">Not linked to an employee</span>}
                  </span>
                </button>
              </TableCell>
              <TableCell><SplitBar totals={person} /></TableCell>
              <TableCell className="text-right tabular-nums">{formatDuration(person.activeSeconds)}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{formatDuration(person.idleSeconds)}</TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">{formatDuration(person.awaySeconds)}</TableCell>
              <TableCell className="text-right tabular-nums">{idleShare(person)}%</TableCell>
              <TableCell className="text-right tabular-nums">{person.periods}</TableCell>
              <TableCell className="pr-[18px] text-right tabular-nums">{person.longestSeconds > 0 ? formatDuration(person.longestSeconds) : "–"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}

/* ---------- One person's pauses ---------- */

function PeriodsSheet({ person, range, minSeconds, period, onClose }: { person?: IdlePerson; range: LocalRange; minSeconds: number; period: string; onClose: () => void }) {
  const query = useInfiniteQuery(
    ["agent-idle-periods", person?.key, range.from, range.to, minSeconds],
    ({ pageParam = 1 }) => getIdlePeriods(range, minSeconds, person!.key, pageParam as number),
    { enabled: !!person, getNextPageParam: (last, pages) => (last.length === IDLE_PERIOD_PAGE ? pages.length + 1 : undefined), staleTime: 60 * 1000 }
  );
  const periods = query.data?.pages.flat() ?? [];
  return (
    <Sheet open={!!person} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md">
        {person && (
          <>
            <SheetHeader className="border-b px-5 py-4 text-left">
              <div className="flex items-center gap-3 pr-6">
                <PersonAvatar name={person.name} className="h-9 w-9" />
                <div className="min-w-0">
                  <SheetTitle className="truncate text-base">{person.name}</SheetTitle>
                  <SheetDescription>{person.periods} {person.periods === 1 ? "pause" : "pauses"}, newest first</SheetDescription>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 text-sm">
                <span><span className="font-semibold tabular-nums">{formatDuration(person.idleSeconds)}</span> idle</span>
                <span><span className="font-semibold tabular-nums">{formatDuration(person.awaySeconds)}</span> away</span>
                <Button asChild variant="outline" size="sm" className="ml-auto h-8 text-sm">
                  <Link to={`${EMPLOYEE_PATH}?person=${encodeURIComponent(person.key)}&period=${period === "today" ? "day" : period}`}>See all activity</Link>
                </Button>
              </div>
            </SheetHeader>

            <div className="px-5 py-3">
              {query.error ? (
                <Message title="The pauses could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
              ) : query.isLoading ? (
                <div className="space-y-3 py-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : periods.length === 0 ? (
                <p className="py-3 text-sm text-muted-foreground">No pauses of this length in the period.</p>
              ) : (
                <>
                  <ul>
                    {periods.map((entry) => (
                      <li key={entry.id} className="flex items-center gap-3 border-b py-2.5 last:border-b-0">
                        <span className="min-w-0 flex-1 text-sm">
                          <span className="block font-medium tabular-nums">
                            {entry.start ? format(entry.start, "EEE d MMM, h:mm aaa") : "Unknown start"}
                            {entry.end && <span className="font-normal text-muted-foreground"> to {format(entry.end, "h:mm aaa")}</span>}
                          </span>
                          {entry.device && <span className="block truncate text-xs text-muted-foreground">{entry.device}</span>}
                        </span>
                        <Badge variant="outline" className="shrink-0 font-normal shadow-none">
                          <Dot className={cn("mr-1.5", KIND[entry.kind].bar)} />
                          {KIND[entry.kind].label}
                        </Badge>
                        <span className="w-16 shrink-0 text-right text-sm font-semibold tabular-nums">{formatDuration(entry.seconds)}</span>
                      </li>
                    ))}
                  </ul>
                  {query.hasNextPage && (
                    <Button variant="outline" size="sm" className="mt-3 text-sm" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
                      {query.isFetchingNextPage ? "Loading…" : "Show more"}
                    </Button>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
