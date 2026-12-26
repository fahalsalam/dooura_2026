import { useMemo } from "react";
import { useQuery } from "react-query";
import { Link, useSearchParams } from "react-router-dom";
import { addDays, format, formatDistanceToNowStrict } from "date-fns";
import { BellRing, Camera, CheckCircle2, Clock, Coffee, Link2Off, MonitorOff, MonitorSmartphone, Tags, Target, UserMinus, Users, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dot, Message, Page, PageHeader, Panel, errorText } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { cn } from "@/lib/utils";
import { IconChip, PersonAvatar, type Tone } from "@/pages/AdminDashboard/components/CompanyDashboardPanels";
import { getMonitoringOverview, type LocalRange, type MonitoringOverview, type OverviewPerson, type Rating } from "@/services/employeeActivity";
import { Applications, RATING, Stat, Trend, Websites, share } from "./EmployeeActivityPage";

type Period = "today" | "7d" | "30d";
const PERIODS: { value: Period; label: string; days: number }[] = [
  { value: "today", label: "Today", days: 1 },
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
];
const EMPLOYEE_PATH = "/app/reports/employee-activity";
/** The agent uploads every minute or so; ten minutes allows for a few missed uploads. */
const ONLINE_MS = 10 * 60 * 1000;
const dayKey = (date: Date) => format(date, "yyyy-MM-dd");

export default function MonitoringOverviewPage() {
  const [search, setSearch] = useSearchParams();
  const period = PERIODS.find((entry) => entry.value === search.get("period")) ?? PERIODS[0];
  const today = dayKey(new Date());
  const range: LocalRange = useMemo(
    () => ({ from: dayKey(addDays(new Date(`${today}T00:00:00`), -(period.days - 1))), to: today }),
    [period.days, today]
  );
  const query = useQuery(["monitoring-overview", range.from, range.to], () => getMonitoringOverview(range), {
    keepPreviousData: true,
    staleTime: 60 * 1000,
    refetchInterval: 2 * 60 * 1000,
  });

  return (
    <Page className="max-w-none">
      <PageHeader
        title="Monitoring"
        description="What the desktop agent recorded across the company: time, productivity, applications and websites."
        actions={
          <Select value={period.value} onValueChange={(value) => setSearch({ period: value }, { replace: true })}>
            <SelectTrigger className="h-9 w-40 shadow-none" aria-label="Period"><SelectValue /></SelectTrigger>
            <SelectContent>{PERIODS.map((entry) => <SelectItem key={entry.value} value={entry.value}>{entry.label}</SelectItem>)}</SelectContent>
          </Select>
        }
      />
      {query.error ? (
        <Panel title="Monitoring"><Message title="Monitoring data could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} /></Panel>
      ) : !query.data ? (
        <div className="grid gap-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-72 w-full" /></div>
      ) : (
        <Overview data={query.data} period={period.value} />
      )}
    </Page>
  );
}

function Overview({ data, period }: { data: MonitoringOverview; period: Period }) {
  const s = data.summary;
  const personLink = (person: OverviewPerson) =>
    `${EMPLOYEE_PATH}?person=${encodeURIComponent(person.key)}&period=${period === "today" ? "day" : period}`;

  if (s.devices === 0 && s.activeSeconds === 0) {
    return (
      <Panel title="Monitoring">
        <Message title="No desktop agent has reported yet" description="Install the agent on your team's PCs; their activity appears here a few minutes later." />
      </Panel>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat icon={Users} tone="indigo" label="Online now" value={<>{s.onlineNow}<span className="text-sm font-normal text-muted-foreground"> / {s.employees}</span></>} note={`${s.people} active in period`} />
        <Stat icon={Clock} tone="sky" label="Active time" value={formatDuration(s.activeSeconds)} note={`${share(s.taskSeconds, s.activeSeconds)}% on a task`} />
        <Stat icon={CheckCircle2} tone="emerald" label="Productive" value={`${share(s.productiveSeconds, s.activeSeconds)}%`} note={formatDuration(s.productiveSeconds)} />
        <Stat icon={Coffee} tone="amber" label="Idle" value={formatDuration(s.idleSeconds)} note="No keyboard or mouse" />
        <Stat icon={Camera} tone="violet" label="Screenshots" value={s.screenshots} />
        <Stat icon={MonitorSmartphone} tone="cyan" label="Devices reporting" value={<>{s.devicesReporting}<span className="text-sm font-normal text-muted-foreground"> / {s.devices}</span></>} note="In the last 24 hours" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        {period === "today" ? <ProductivityToday data={data} /> : <Trend data={data} />}
        <Alerts data={data} />
      </div>

      <People people={data.people} link={personLink} />

      <div className="grid gap-4 xl:grid-cols-2">
        <Applications data={data} />
        <Websites data={data} />
      </div>
    </>
  );
}

/* ---------- Productivity for a single day ---------- */

function ProductivityToday({ data }: { data: MonitoringOverview }) {
  const s = data.summary;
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
    return Array.from(byName.values()).sort((a, b) => b.seconds - a.seconds).slice(0, 6);
  }, [data.apps]);
  const maxCategory = categories[0]?.seconds || 1;

  return (
    <Panel title="Productivity today" icon={<IconChip icon={Target} tone="emerald" />}>
      <div className="px-[18px] pb-4">
        {s.activeSeconds === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">No activity has been recorded today.</p>
        ) : (
          <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
            <div>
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
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Top categories</p>
              <ul className="space-y-2.5 text-sm">
                {categories.map((category) => (
                  <li key={category.name}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate">{category.name}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{formatDuration(category.seconds)}</span>
                    </div>
                    <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-full bg-track">
                      <span className="block h-full rounded-full" style={{ width: `${Math.max(2, (category.seconds / maxCategory) * 100)}%`, background: category.color }} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}

/* ---------- Alerts ---------- */

function Alerts({ data }: { data: MonitoringOverview }) {
  const s = data.summary;
  const noActivity = data.people.filter((person) => person.linked && person.activeSeconds === 0).length;
  const silent = s.devices - s.devicesReporting;
  const items: { icon: LucideIcon; tone: Tone; label: string; note: string; count: number | string; to?: string; warn?: boolean }[] = [
    { icon: UserMinus, tone: "slate", label: "No activity in this period", note: "Active employees with nothing recorded", count: noActivity, to: "/app/attendance", warn: noActivity > 0 },
    { icon: MonitorOff, tone: "emerald", label: "Devices not reporting", note: "Silent for more than a day", count: silent, to: "/app/reports/devices", warn: silent > 0 },
    { icon: Link2Off, tone: "cyan", label: "Logins not linked", note: "Activity with no employee", count: s.unlinkedLogins, to: "/app/settings/agents", warn: s.unlinkedLogins > 0 },
    {
      icon: Tags,
      tone: "orange",
      label: "Uncategorized time",
      note: "In applications with no productivity rule",
      count: `${share(s.uncategorizedSeconds, s.activeSeconds)}%`,
      warn: share(s.uncategorizedSeconds, s.activeSeconds) >= 25,
    },
  ];

  return (
    <Panel title="Needs attention" icon={<IconChip icon={BellRing} tone="rose" />}>
      <ul className="px-[18px] pb-2">
        {items.map((item) => {
          const body = (
            <>
              <IconChip icon={item.icon} tone={item.tone} className="h-8 w-8" />
              <span className="min-w-0 flex-1">
                <span className={cn("block text-sm font-medium", item.to && "group-hover:text-brand-ink group-hover:underline")}>{item.label}</span>
                <span className="block truncate text-xs text-muted-foreground">{item.note}</span>
              </span>
              <Badge
                variant="outline"
                className={cn("min-w-8 justify-center border-transparent px-2 text-sm tabular-nums shadow-none", item.warn ? "bg-warning/15 text-warning" : "bg-muted text-muted-foreground")}
              >
                {item.count}
              </Badge>
            </>
          );
          return (
            <li key={item.label} className="border-b last:border-b-0">
              {item.to ? (
                <Link to={item.to} className="group flex items-center gap-3 rounded-sm py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</Link>
              ) : (
                <div className="flex items-center gap-3 py-2.5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/* ---------- People ---------- */

function People({ people, link }: { people: OverviewPerson[]; link: (person: OverviewPerson) => string }) {
  const now = Date.now();
  const max = people[0]?.activeSeconds || 1;
  return (
    <Panel title="People" icon={<IconChip icon={Users} tone="indigo" />} aside={<span className="text-sm text-muted-foreground">Most active first. Select a name for the full picture.</span>}>
      {people.length === 0 ? (
        <p className="px-[18px] pb-5 pt-2 text-sm text-muted-foreground">No people to show.</p>
      ) : (
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[26%] pl-[18px]">Person</TableHead>
              <TableHead className="w-[22%]">Active time</TableHead>
              <TableHead className="text-right">On a task</TableHead>
              <TableHead className="text-right">Productive</TableHead>
              <TableHead className="text-right">Idle</TableHead>
              <TableHead className="text-right">Screenshots</TableHead>
              <TableHead className="pr-[18px]">Last activity</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((person) => {
              const online = !!person.lastAt && now - person.lastAt.getTime() < ONLINE_MS;
              const none = person.activeSeconds === 0;
              return (
                <TableRow key={person.key}>
                  <TableCell className="pl-[18px]">
                    <Link to={link(person)} className="group flex min-w-0 items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="relative">
                        <PersonAvatar name={person.name} className="h-8 w-8" />
                        <span aria-hidden className={cn("absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-card", online ? "bg-success" : "bg-neutral-mark")} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium group-hover:text-brand-ink group-hover:underline">{person.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{!person.linked ? "Login not linked to an employee" : online ? "Online" : none ? "No activity" : "Offline"}</span>
                      </span>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2.5">
                      <span aria-hidden className="block h-1.5 flex-1 overflow-hidden rounded-full bg-track">
                        {!none && <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(2, (person.activeSeconds / max) * 100)}%` }} />}
                      </span>
                      <span className={cn("w-16 shrink-0 text-right tabular-nums", none && "text-muted-foreground")}>{none ? "–" : formatDuration(person.activeSeconds)}</span>
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{none ? "–" : `${share(person.taskSeconds, person.activeSeconds)}%`}</TableCell>
                  <TableCell className="text-right tabular-nums">{none ? "–" : `${share(person.productiveSeconds, person.activeSeconds)}%`}</TableCell>
                  <TableCell className="text-right tabular-nums">{none ? "–" : formatDuration(person.idleSeconds)}</TableCell>
                  <TableCell className="text-right tabular-nums">{person.screenshots || "–"}</TableCell>
                  <TableCell className="whitespace-nowrap pr-[18px] text-muted-foreground">{person.lastAt ? formatDistanceToNowStrict(person.lastAt, { addSuffix: true }) : "–"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}
