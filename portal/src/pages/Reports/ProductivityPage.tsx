import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Link, useSearchParams } from "react-router-dom";
import { addDays, format } from "date-fns";
import { Building2, CheckCircle2, FolderOpenDot, Gauge, ListChecks, PieChart, SlidersHorizontal, Tags, ThumbsDown, Trophy, UserRound, Users, type LucideIcon } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LegendItem, Message, Page, PageHeader, Panel, errorText } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { cn } from "@/lib/utils";
import { IconChip, PersonAvatar } from "@/pages/AdminDashboard/components/CompanyDashboardPanels";
import { getProductivity, type LocalRange, type Productivity, type ProductivityPerson, type ProductivityTask, type Rating } from "@/services/employeeActivity";
import { RATING, Stat, Trend, share } from "./EmployeeActivityPage";
import { RulesView } from "./ProductivityRules";

type View = "scores" | "rules";
type Group = "people" | "teams" | "departments" | "tasks" | "projects";
const PERIODS = [
  { value: "today", label: "Today", days: 1 },
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
];
const GROUPS: { value: Group; label: string; icon: LucideIcon }[] = [
  { value: "people", label: "People", icon: UserRound },
  { value: "teams", label: "Teams", icon: Users },
  { value: "departments", label: "Departments", icon: Building2 },
  { value: "tasks", label: "Tasks", icon: ListChecks },
  { value: "projects", label: "Projects", icon: FolderOpenDot },
];
const HEADING: Record<Group, string> = { people: "Person", teams: "Team", departments: "Department", tasks: "Task", projects: "Project" };
const NO_TASK = "No task running";
const EMPLOYEE_PATH = "/app/reports/employee-activity";
const UNLINKED = "Not linked to an employee";
const dayKey = (date: Date) => format(date, "yyyy-MM-dd");

export default function ProductivityPage() {
  const [search, setSearch] = useSearchParams();
  const view: View = search.get("view") === "rules" ? "rules" : "scores";
  const period = PERIODS.find((entry) => entry.value === search.get("period")) ?? PERIODS[1];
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
  const query = useQuery(["agent-productivity", range.from, range.to], () => getProductivity(range), { keepPreviousData: true, staleTime: 60 * 1000 });

  return (
    <Page className="max-w-none">
      <PageHeader
        title="Productivity"
        description="How the company's active time is rated, and the rules that decide the rating."
        actions={
          <>
            <Tabs value={view} onValueChange={(value) => set({ view: value })}>
              <TabsList className="h-9">
                <TabsTrigger value="scores" className="gap-1.5"><Gauge className="h-4 w-4" aria-hidden />Scores</TabsTrigger>
                <TabsTrigger value="rules" className="gap-1.5"><SlidersHorizontal className="h-4 w-4" aria-hidden />Categories and rules</TabsTrigger>
              </TabsList>
            </Tabs>
            <Select value={period.value} onValueChange={(value) => set({ period: value })}>
              <SelectTrigger className="h-9 w-40 shadow-none" aria-label="Period"><SelectValue /></SelectTrigger>
              <SelectContent>{PERIODS.map((entry) => <SelectItem key={entry.value} value={entry.value}>{entry.label}</SelectItem>)}</SelectContent>
            </Select>
          </>
        }
      />
      {query.error ? (
        <Panel title="Productivity"><Message title="Productivity could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} /></Panel>
      ) : !query.data ? (
        <div className="grid gap-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-72 w-full" /></div>
      ) : view === "scores" ? (
        <Scores data={query.data} period={period.value} onOpenRules={() => set({ view: "rules" })} />
      ) : (
        <RulesView data={query.data} range={range} />
      )}
    </Page>
  );
}

/* ---------- Scores ---------- */

interface Totals {
  activeSeconds: number;
  productiveSeconds: number;
  neutralSeconds: number;
  unproductiveSeconds: number;
  uncategorizedSeconds: number;
}
const ZERO: Totals = { activeSeconds: 0, productiveSeconds: 0, neutralSeconds: 0, unproductiveSeconds: 0, uncategorizedSeconds: 0 };
const add = (a: Totals, b: Totals): Totals => ({
  activeSeconds: a.activeSeconds + b.activeSeconds,
  productiveSeconds: a.productiveSeconds + b.productiveSeconds,
  neutralSeconds: a.neutralSeconds + b.neutralSeconds,
  unproductiveSeconds: a.unproductiveSeconds + b.unproductiveSeconds,
  uncategorizedSeconds: a.uncategorizedSeconds + b.uncategorizedSeconds,
});

function Scores({ data, period, onOpenRules }: { data: Productivity; period: string; onOpenRules: () => void }) {
  const total = data.people.reduce<Totals>(add, ZERO);
  if (total.activeSeconds === 0) {
    return (
      <Panel title="Scores">
        <Message title="No activity was recorded in this period" description="Scores appear once the desktop agent reports time for this period. Try a longer period." />
      </Panel>
    );
  }
  const best = data.people.filter((person) => person.activeSeconds >= total.activeSeconds / data.people.length / 4)
    .sort((a, b) => share(b.productiveSeconds, b.activeSeconds) - share(a.productiveSeconds, a.activeSeconds))[0];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat icon={Gauge} tone="indigo" label="Productivity score" value={`${share(total.productiveSeconds, total.activeSeconds)}%`} note="Productive share of active time" />
        <Stat icon={CheckCircle2} tone="emerald" label="Productive time" value={formatDuration(total.productiveSeconds)} note={`of ${formatDuration(total.activeSeconds)}`} />
        <Stat icon={ThumbsDown} tone="rose" label="Unproductive time" value={formatDuration(total.unproductiveSeconds)} note={`${share(total.unproductiveSeconds, total.activeSeconds)}%`} />
        <Stat icon={Tags} tone="orange" label="With no rule yet" value={formatDuration(total.uncategorizedSeconds)} note={`${share(total.uncategorizedSeconds, total.activeSeconds)}%, counted as neutral`} />
      </div>

      {share(total.uncategorizedSeconds, total.activeSeconds) >= 25 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          <Tags className="h-4 w-4 shrink-0 text-warning" aria-hidden />
          <p className="min-w-0 flex-1 basis-64">
            {share(total.uncategorizedSeconds, total.activeSeconds)}% of the time was spent in programs that have no rule, so it counts as neutral and the scores below are lower than they should be.
          </p>
          <button type="button" onClick={onOpenRules} className="rounded-sm font-medium text-brand-ink underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Rate these programs
          </button>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        {period === "today" ? <RatedSplit total={total} /> : <Trend data={data} />}
        <Categories data={data} total={total} />
      </div>

      <ScoreTable people={data.people} tasks={data.tasks} period={period} best={best} />
    </>
  );
}

function RatedSplit({ total }: { total: Totals }) {
  const parts: { rating: Rating; seconds: number }[] = [
    { rating: 2, seconds: total.productiveSeconds },
    { rating: 1, seconds: total.neutralSeconds },
    { rating: 0, seconds: total.unproductiveSeconds },
  ];
  return (
    <Panel title="How today's time was rated" icon={<IconChip icon={PieChart} tone="sky" />}>
      <div className="space-y-5 px-[18px] pb-5 pt-2">
        <SplitBar totals={total} className="h-4" />
        <dl className="grid grid-cols-3 gap-3">
          {parts.map((part) => (
            <div key={part.rating}>
              <dt><LegendItem className={RATING[part.rating].bar}>{RATING[part.rating].label}</LegendItem></dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{share(part.seconds, total.activeSeconds)}%</dd>
              <dd className="text-sm tabular-nums text-muted-foreground">{formatDuration(part.seconds)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Panel>
  );
}

/** Productive, neutral and unproductive as one bar. Segments keep a 2px gap so they read apart without colour. */
function SplitBar({ totals, className }: { totals: Totals; className?: string }) {
  const parts: { rating: Rating; seconds: number }[] = [
    { rating: 2, seconds: totals.productiveSeconds },
    { rating: 1, seconds: totals.neutralSeconds },
    { rating: 0, seconds: totals.unproductiveSeconds },
  ];
  const label = parts.map((part) => `${RATING[part.rating].label} ${share(part.seconds, totals.activeSeconds)}%`).join(", ");
  return (
    <span role="img" aria-label={label} title={label} className={cn("flex h-2 w-full gap-0.5 overflow-hidden rounded-full", className)}>
      {totals.activeSeconds === 0 ? (
        <span className="h-full w-full bg-track" />
      ) : (
        parts.filter((part) => part.seconds > 0).map((part) => (
          <span key={part.rating} className={cn("h-full min-w-[3px]", RATING[part.rating].bar)} style={{ flexGrow: part.seconds, flexBasis: 0 }} />
        ))
      )}
    </span>
  );
}

function Categories({ data, total }: { data: Productivity; total: Totals }) {
  const rows = [
    ...data.categories.filter((category) => category.activeSeconds > 0).map((category) => ({ key: String(category.id), name: category.name, rating: category.rating, seconds: category.activeSeconds, note: RATING[category.rating].label })),
    ...(total.uncategorizedSeconds > 0 ? [{ key: "none", name: "No rule yet", rating: 1 as Rating, seconds: total.uncategorizedSeconds, note: "Counted as neutral" }] : []),
  ].sort((a, b) => b.seconds - a.seconds);
  const max = rows[0]?.seconds || 1;
  return (
    <Panel title="Time by category" icon={<IconChip icon={Tags} tone="violet" />}>
      <ul className="px-[18px] pb-3">
        {rows.map((row) => (
          <li key={row.key} className="border-b py-2.5 last:border-b-0">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium">{row.name}<span className="ml-2 font-normal text-muted-foreground">{row.note}</span></span>
              <span className="shrink-0 tabular-nums">{formatDuration(row.seconds)}<span className="ml-2 text-muted-foreground">{share(row.seconds, total.activeSeconds)}%</span></span>
            </div>
            <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
              <span className={cn("block h-full rounded-full", RATING[row.rating].bar)} style={{ width: `${Math.max(2, (row.seconds / max) * 100)}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

interface Line extends Totals {
  key: string;
  name: string;
  note?: string;
  link?: string;
  members?: number;
}

/** A person in two teams counts in both; someone in none is listed under "No team". */
function groupLines(people: ProductivityPerson[], names: (person: ProductivityPerson) => string[], none: string): Line[] {
  const lines = new Map<string, Line>();
  for (const person of people) {
    const own = !person.linked ? [UNLINKED] : names(person).length ? names(person) : [none];
    for (const name of own) {
      const line = lines.get(name) ?? { key: name, name, members: 0, ...ZERO };
      lines.set(name, { ...line, ...add(line, person), members: (line.members ?? 0) + 1 });
    }
  }
  return Array.from(lines.values());
}

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;

/** One line per task; the time with no task timer running is its own line, last. */
function taskLines(tasks: ProductivityTask[]): Line[] {
  return tasks.map((task) =>
    task.id == null
      ? { ...task, key: "t:none", name: NO_TASK, note: "Time while no task timer was running" }
      : { ...task, key: `t:${task.id}`, note: `${task.project ?? "No project"}, ${count(task.people, "person", "people")}` }
  );
}

/** Tasks added up by their project. A task with no project goes under "No project". */
function projectLines(tasks: ProductivityTask[]): Line[] {
  const lines = new Map<string, Line & { tasks: number }>();
  for (const task of tasks) {
    const name = task.id == null ? NO_TASK : task.project ?? "No project";
    const line = lines.get(name) ?? { key: `p:${name}`, name, tasks: 0, ...ZERO };
    lines.set(name, { ...line, ...add(line, task), tasks: line.tasks + (task.id == null ? 0 : 1) });
  }
  return Array.from(lines.values()).map((line) => ({ ...line, note: line.name === NO_TASK ? "Time while no task timer was running" : count(line.tasks, "task", "tasks") }));
}

function ScoreTable({ people, tasks, period, best }: { people: ProductivityPerson[]; tasks: ProductivityTask[]; period: string; best?: ProductivityPerson }) {
  const [group, setGroup] = useState<Group>("people");
  const lines: Line[] = useMemo(() => {
    const built =
      group === "people"
        ? people.map((person) => ({
            ...person,
            note: person.linked ? person.department ?? undefined : UNLINKED,
            link: `${EMPLOYEE_PATH}?person=${encodeURIComponent(person.key)}&period=${period === "today" ? "day" : period}`,
          }))
        : group === "teams"
          ? groupLines(people, (person) => person.teams, "No team")
          : group === "departments"
            ? groupLines(people, (person) => (person.department ? [person.department] : []), "No department")
            : group === "tasks"
              ? taskLines(tasks)
              : projectLines(tasks);
    // Time with no task running always goes last, so real tasks are read first.
    return built.sort((a, b) => Number(a.name === NO_TASK) - Number(b.name === NO_TASK) || b.activeSeconds - a.activeSeconds);
  }, [group, people, tasks, period]);
  const byTask = group === "tasks" || group === "projects";
  const noun = GROUPS.find((entry) => entry.value === group)!;
  const ungrouped = (group === "teams" || group === "departments") && lines.every((line) => line.name === UNLINKED || line.name.startsWith("No "));
  const noTaskTime = byTask && lines.every((line) => line.name === NO_TASK);

  return (
    <Panel
      title="Scores"
      icon={<IconChip icon={Trophy} tone="amber" />}
      aside={
        <Tabs value={group} onValueChange={(value) => setGroup(value as Group)}>
          <TabsList className="h-9">
            {GROUPS.map((entry) => <TabsTrigger key={entry.value} value={entry.value} className="gap-1.5"><entry.icon className="h-4 w-4" aria-hidden />{entry.label}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      }
    >
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-[18px] pb-2">
        <LegendItem className="bg-success">Productive</LegendItem>
        <LegendItem className="bg-neutral-mark">Neutral</LegendItem>
        <LegendItem className="bg-destructive">Unproductive</LegendItem>
      </div>
      <Table className="min-w-[820px]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[28%] pl-[18px]">{HEADING[group]}</TableHead>
            <TableHead className="w-[26%]">Split</TableHead>
            <TableHead className="text-right">Score</TableHead>
            <TableHead className="text-right">Productive</TableHead>
            <TableHead className="text-right">Unproductive</TableHead>
            <TableHead className="pr-[18px] text-right">Active time</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((line) => (
            <TableRow key={line.key}>
              <TableCell className="pl-[18px]">
                <span className="flex min-w-0 items-center gap-2.5">
                  {group === "people" ? <PersonAvatar name={line.name} className="h-8 w-8" /> : <IconChip icon={noun.icon} tone={byTask && line.name !== NO_TASK ? "indigo" : "slate"} className="h-8 w-8" />}
                  <span className="min-w-0">
                    {line.link ? (
                      <Link to={line.link} className="block truncate rounded-sm font-medium hover:text-brand-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{line.name}</Link>
                    ) : (
                      <span className="block truncate font-medium">{line.name}</span>
                    )}
                    <span className="block truncate text-xs text-muted-foreground">
                      {line.members != null ? `${line.members} ${line.members === 1 ? "person" : "people"}` : line.note}
                      {best && line.key === best.key && lines.length > 1 && <span className="text-success">{line.note ? `, ` : ""}{line.note ? "highest score" : "Highest score"}</span>}
                    </span>
                  </span>
                </span>
              </TableCell>
              <TableCell><SplitBar totals={line} /></TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{share(line.productiveSeconds, line.activeSeconds)}%</TableCell>
              <TableCell className="text-right tabular-nums">{formatDuration(line.productiveSeconds)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatDuration(line.unproductiveSeconds)}</TableCell>
              <TableCell className="pr-[18px] text-right tabular-nums">{formatDuration(line.activeSeconds)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {noTaskTime && (
        <p className="px-[18px] pb-4 pt-2 text-sm text-muted-foreground">
          No time was recorded on a task in this period. Time counts for a task while that person has its timer running in the portal.
        </p>
      )}
      {byTask && !noTaskTime && (
        <p className="px-[18px] pb-4 pt-2 text-xs text-muted-foreground">
          Time counts for a task while that person has its timer running. The score is the share of that time spent in productive applications.
        </p>
      )}
      {ungrouped && (
        <p className="px-[18px] pb-4 pt-2 text-sm text-muted-foreground">
          {group === "teams"
            ? "Nobody with activity is in a team yet. Add people to teams under Settings to compare teams here."
            : "Nobody with activity has a department yet. Set it on each employee to compare departments here."}
        </p>
      )}
      {group === "teams" && !ungrouped && <p className="px-[18px] pb-4 pt-2 text-xs text-muted-foreground">Someone in two teams counts in both.</p>}
    </Panel>
  );
}
