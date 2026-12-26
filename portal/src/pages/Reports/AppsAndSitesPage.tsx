import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "react-query";
import { Link, useSearchParams } from "react-router-dom";
import { addDays, format } from "date-fns";
import { AppWindow, Clock, Globe, MousePointerClick, Search, Tags, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Message, Page, PageHeader, Panel, errorText } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { cn } from "@/lib/utils";
import { PersonAvatar } from "@/pages/AdminDashboard/components/CompanyDashboardPanels";
import {
  getAppDetail,
  getAppsList,
  getSiteDetail,
  getSitesList,
  type AppListEntry,
  type LocalRange,
  type SiteListEntry,
  type UsageDetail,
} from "@/services/employeeActivity";
import { RATING, RatingBadge, Stat, share } from "./EmployeeActivityPage";

type View = "apps" | "sites";
type Filter = "all" | "productive" | "neutral" | "unproductive" | "uncategorized";
const PERIODS = [
  { value: "today", label: "Today", days: 1 },
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
];
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All ratings" },
  { value: "productive", label: "Productive" },
  { value: "neutral", label: "Neutral" },
  { value: "unproductive", label: "Unproductive" },
  { value: "uncategorized", label: "No rule yet" },
];
const EMPLOYEE_PATH = "/app/reports/employee-activity";
const dayKey = (date: Date) => format(date, "yyyy-MM-dd");
const matches = (entry: { rating: number; hasRule: boolean }, filter: Filter) =>
  filter === "all" ||
  (filter === "uncategorized" ? !entry.hasRule : entry.hasRule && entry.rating === { productive: 2, neutral: 1, unproductive: 0 }[filter]);

export default function AppsAndSitesPage() {
  const [search, setSearch] = useSearchParams();
  const view: View = search.get("view") === "sites" ? "sites" : "apps";
  const period = PERIODS.find((entry) => entry.value === search.get("period")) ?? PERIODS[1];
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<{ view: View; name: string } | null>(null);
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
  const apps = useQuery(["agent-apps", range.from, range.to], () => getAppsList(range), { keepPreviousData: true, staleTime: 60 * 1000 });
  const sites = useQuery(["agent-sites", range.from, range.to], () => getSitesList(range), { keepPreviousData: true, staleTime: 60 * 1000 });
  const needle = text.trim().toLowerCase();
  const shownApps = (apps.data ?? []).filter((app) => matches(app, filter) && (!needle || `${app.name} ${app.executable} ${app.category}`.toLowerCase().includes(needle)));
  const shownSites = (sites.data ?? []).filter((site) => matches(site, filter) && (!needle || `${site.domain} ${site.category}`.toLowerCase().includes(needle)));

  const totalActive = (apps.data ?? []).reduce((sum, app) => sum + app.activeSeconds, 0);
  const noRule = (apps.data ?? []).filter((app) => !app.hasRule);
  const noRuleSeconds = noRule.reduce((sum, app) => sum + app.activeSeconds, 0);
  const totalVisits = (sites.data ?? []).reduce((sum, site) => sum + site.visits, 0);
  const query = view === "apps" ? apps : sites;

  return (
    <Page className="max-w-none">
      <PageHeader
        title="Applications and websites"
        description="Everything the company used, with the time or visits, who used it and how it is rated."
        actions={
          <Select value={period.value} onValueChange={(value) => set({ period: value })}>
            <SelectTrigger className="h-9 w-40 shadow-none" aria-label="Period"><SelectValue /></SelectTrigger>
            <SelectContent>{PERIODS.map((entry) => <SelectItem key={entry.value} value={entry.value}>{entry.label}</SelectItem>)}</SelectContent>
          </Select>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat icon={AppWindow} tone="violet" label="Applications" value={apps.data ? apps.data.length : "–"} note={apps.data ? formatDuration(totalActive) : undefined} />
        <Stat icon={Tags} tone="orange" label="With no rule yet" value={apps.data ? noRule.length : "–"} note={apps.data ? `${share(noRuleSeconds, totalActive)}% of the time` : undefined} />
        <Stat icon={Globe} tone="cyan" label="Websites" value={sites.data ? sites.data.length : "–"} note={sites.data ? `${totalVisits} visits` : undefined} />
        <Stat icon={Clock} tone="sky" label="Most used" value={<span className="text-base">{apps.data?.[0]?.name ?? "–"}</span>} note={apps.data?.[0] ? formatDuration(apps.data[0].activeSeconds) : undefined} />
      </div>

      <Panel
        title={view === "apps" ? "Applications" : "Websites"}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={view} onValueChange={(value) => set({ view: value })}>
              <TabsList className="h-9">
                <TabsTrigger value="apps" className="gap-1.5"><AppWindow className="h-4 w-4" aria-hidden />Applications</TabsTrigger>
                <TabsTrigger value="sites" className="gap-1.5"><Globe className="h-4 w-4" aria-hidden />Websites</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={text} onChange={(event) => setText(event.target.value)} placeholder={view === "apps" ? "Find an application" : "Find a website"} aria-label="Search" className="h-9 w-52 pl-8 shadow-none" />
            </div>
            <Select value={filter} onValueChange={(value) => setFilter(value as Filter)}>
              <SelectTrigger className="h-9 w-36 shadow-none" aria-label="Rating"><SelectValue /></SelectTrigger>
              <SelectContent>{FILTERS.map((entry) => <SelectItem key={entry.value} value={entry.value}>{entry.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        }
      >
        {query.error ? (
          <Message title="This list could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        ) : !query.data ? (
          <div className="space-y-3 px-[18px] pb-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
        ) : view === "apps" ? (
          <AppsTable apps={shownApps} total={apps.data?.length ?? 0} onOpen={(name) => setSelected({ view: "apps", name })} />
        ) : (
          <SitesTable sites={shownSites} total={sites.data?.length ?? 0} onOpen={(name) => setSelected({ view: "sites", name })} />
        )}
      </Panel>

      <DetailSheet
        selected={selected}
        range={range}
        period={period.value}
        app={selected?.view === "apps" ? apps.data?.find((app) => app.name === selected.name) : undefined}
        site={selected?.view === "sites" ? sites.data?.find((site) => site.domain === selected.name) : undefined}
        onClose={() => setSelected(null)}
      />
    </Page>
  );
}

const AppIcon = ({ app, className = "h-7 w-7" }: { app: { name: string; icon: string | null }; className?: string }) =>
  app.icon ? (
    <img src={app.icon} alt="" className={cn("shrink-0 object-contain", className)} />
  ) : (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-md bg-muted text-[11px] font-semibold text-muted-foreground", className)}>{app.name.slice(0, 2).toUpperCase()}</span>
  );

const rowButton = "group flex w-full min-w-0 items-center gap-2.5 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const Empty = ({ total, noun }: { total: number; noun: string }) => (
  <p className="px-[18px] pb-5 pt-2 text-sm text-muted-foreground">{total ? `No ${noun} match the search and rating.` : `No ${noun} were recorded in this period.`}</p>
);

function AppsTable({ apps, total, onOpen }: { apps: AppListEntry[]; total: number; onOpen: (name: string) => void }) {
  if (apps.length === 0) return <Empty total={total} noun="applications" />;
  const max = Math.max(...apps.map((app) => app.activeSeconds), 1);
  return (
    <Table className="min-w-[760px]">
      <TableHeader>
        <TableRow>
          <TableHead className="w-[30%] pl-[18px]">Application</TableHead>
          <TableHead className="w-[26%]">Active time</TableHead>
          <TableHead className="text-right">People</TableHead>
          <TableHead>Category</TableHead>
          <TableHead className="pr-[18px]">Last used</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {apps.map((app) => (
          <TableRow key={app.name}>
            <TableCell className="pl-[18px]">
              <button type="button" className={rowButton} onClick={() => onOpen(app.name)} title={`See who used ${app.name}`}>
                <AppIcon app={app} />
                <span className="min-w-0">
                  <span className="block truncate font-medium group-hover:text-brand-ink group-hover:underline">{app.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{app.executable}</span>
                </span>
              </button>
            </TableCell>
            <TableCell>
              <span className="flex items-center gap-2.5">
                <span aria-hidden className="block h-1.5 flex-1 overflow-hidden rounded-full bg-track">
                  <span className={cn("block h-full rounded-full", RATING[app.rating].bar)} style={{ width: `${Math.max(2, (app.activeSeconds / max) * 100)}%` }} />
                </span>
                <span className="w-16 shrink-0 text-right tabular-nums">{formatDuration(app.activeSeconds)}</span>
              </span>
            </TableCell>
            <TableCell className="text-right tabular-nums">{app.people}</TableCell>
            <TableCell><RatingBadge rating={app.rating} category={app.hasRule ? app.category : "No rule yet"} /></TableCell>
            <TableCell className="whitespace-nowrap pr-[18px] text-muted-foreground">{app.lastUsedAt ? format(app.lastUsedAt, "d MMM, h:mm aaa") : "–"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function SitesTable({ sites, total, onOpen }: { sites: SiteListEntry[]; total: number; onOpen: (name: string) => void }) {
  if (sites.length === 0) return <Empty total={total} noun="websites" />;
  return (
    <Table className="min-w-[720px]">
      <TableHeader>
        <TableRow>
          <TableHead className="w-[34%] pl-[18px]">Website</TableHead>
          <TableHead className="text-right">Visits</TableHead>
          <TableHead className="text-right">Pages</TableHead>
          <TableHead className="text-right">People</TableHead>
          <TableHead>Category</TableHead>
          <TableHead className="pr-[18px]">Last visit</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sites.map((site) => (
          <TableRow key={site.domain}>
            <TableCell className="pl-[18px]">
              <button type="button" className={rowButton} onClick={() => onOpen(site.domain)} title={`See who visited ${site.domain}`}>
                <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan-500/15 text-cyan-600 dark:text-cyan-400"><Globe className="h-4 w-4" /></span>
                <span className="truncate font-medium group-hover:text-brand-ink group-hover:underline">{site.domain}</span>
              </button>
            </TableCell>
            <TableCell className="text-right tabular-nums">{site.visits}</TableCell>
            <TableCell className="text-right tabular-nums">{site.pages}</TableCell>
            <TableCell className="text-right tabular-nums">{site.people}</TableCell>
            <TableCell><RatingBadge rating={site.rating} category={site.hasRule ? site.category : "No rule yet"} /></TableCell>
            <TableCell className="whitespace-nowrap pr-[18px] text-muted-foreground">{site.lastVisitAt ? format(site.lastVisitAt, "d MMM, h:mm aaa") : "–"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/* ---------- Detail panel ---------- */

function DetailSheet({ selected, range, period, app, site, onClose }: {
  selected: { view: View; name: string } | null;
  range: LocalRange;
  period: string;
  app?: AppListEntry;
  site?: SiteListEntry;
  onClose: () => void;
}) {
  const isApp = selected?.view === "apps";
  const query = useQuery(
    ["agent-usage-detail", selected?.view, selected?.name, range.from, range.to],
    () => (isApp ? getAppDetail(range, selected!.name) : getSiteDetail(range, selected!.name)),
    { enabled: !!selected, staleTime: 60 * 1000 }
  );
  const amount = (value: number) => (isApp ? formatDuration(value) : `${Math.round(value)} ${Math.round(value) === 1 ? "visit" : "visits"}`);
  const entry = app ?? site;

  return (
    <Sheet open={!!selected} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md">
        <SheetHeader className="border-b px-5 py-4 text-left">
          <div className="flex items-center gap-3 pr-6">
            {app ? <AppIcon app={app} className="h-9 w-9" /> : <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-cyan-500/15 text-cyan-600 dark:text-cyan-400"><Globe className="h-5 w-5" /></span>}
            <div className="min-w-0">
              <SheetTitle className="truncate text-base">{selected?.name}</SheetTitle>
              <SheetDescription className="truncate">{app ? app.executable : "Website"}</SheetDescription>
            </div>
          </div>
          {entry && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 text-sm">
              <RatingBadge rating={entry.rating} category={entry.hasRule ? entry.category : "No rule yet"} />
              <span className="tabular-nums">{app ? formatDuration(app.activeSeconds) : `${site!.visits} visits`}</span>
              <span className="text-muted-foreground">{entry.people} {entry.people === 1 ? "person" : "people"}</span>
            </div>
          )}
        </SheetHeader>

        {query.error ? (
          <Message title="The details could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        ) : !query.data ? (
          <div className="space-y-3 p-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
        ) : (
          <DetailBody detail={query.data} amount={amount} isApp={isApp} period={period} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function DetailBody({ detail, amount, isApp, period }: { detail: UsageDetail; amount: (value: number) => string; isApp: boolean; period: string }) {
  const max = Math.max(...detail.people.map((person) => person.amount), 1);
  return (
    <div className="space-y-6 px-5 py-4">
      <Section icon={<Users className="h-4 w-4" aria-hidden />} title={isApp ? "Who used it" : "Who visited it"}>
        {detail.people.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody in this period.</p>
        ) : (
          <ul>
            {detail.people.map((person) => (
              <li key={person.key} className="border-b py-2.5 last:border-b-0">
                <Link
                  to={`${EMPLOYEE_PATH}?person=${encodeURIComponent(person.key)}&period=${period === "today" ? "day" : period}`}
                  className="group flex items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <PersonAvatar name={person.name} className="h-8 w-8" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium group-hover:text-brand-ink group-hover:underline">{person.name}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{amount(person.amount)}</span>
                    </span>
                    <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
                      <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(2, (person.amount / max) * 100)}%` }} />
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">Last {person.lastAt ? format(person.lastAt, "d MMM, h:mm aaa") : "–"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section icon={<MousePointerClick className="h-4 w-4" aria-hidden />} title={isApp ? "Windows and documents" : "Pages"}>
        {detail.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{isApp ? "No window titles were recorded." : "No page titles were recorded."}</p>
        ) : (
          <ul>
            {detail.items.map((item) => (
              <li key={item.name} className="flex items-baseline justify-between gap-3 border-b py-2 text-sm last:border-b-0">
                <span className="min-w-0 truncate" title={item.name}>{item.name}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{amount(item.amount)}</span>
              </li>
            ))}
          </ul>
        )}
        {!isApp && <p className="mt-2 text-xs text-muted-foreground">Page titles only. Full addresses are shown on the employee's own activity screen.</p>}
      </Section>
    </div>
  );
}

const Section = ({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) => (
  <section>
    <h3 className="mb-1.5 flex items-center gap-2 text-sm font-semibold"><span className="text-muted-foreground">{icon}</span>{title}</h3>
    {children}
  </section>
);
