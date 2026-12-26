import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "react-query";
import { Link } from "react-router-dom";
import { format, formatDistanceToNowStrict } from "date-fns";
import { AlertTriangle, BarChart3, CheckCircle2, Laptop, MonitorOff, MonitorSmartphone, Search, Settings, Users, Wifi } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dot, Message, Page, PageHeader, Panel, errorText } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { cn } from "@/lib/utils";
import { AgentDownloadButton } from "@/components/agent/AgentDownload";
import { IconChip, PersonAvatar } from "@/pages/AdminDashboard/components/CompanyDashboardPanels";
import { getDeviceDetail, getDeviceHealth, type DeviceDetail, type DeviceHealth } from "@/services/employeeActivity";
import { Stat } from "./EmployeeActivityPage";

type Status = "online" | "quiet" | "silent";
type Filter = "all" | Status | "attention";
/** The agent contacts the portal every minute or two; ten minutes allows for a few missed tries. */
const ONLINE_SECONDS = 10 * 60;
const DAY_SECONDS = 24 * 60 * 60;
const EMPLOYEE_PATH = "/app/reports/employee-activity";
const SETTINGS_PATH = "/app/settings/agents";

const STATUS: Record<Status, { label: string; dot: string; text: string; explain: string }> = {
  online: { label: "In contact", dot: "bg-success", text: "text-success", explain: "Contacted the portal in the last 10 minutes." },
  quiet: { label: "Quiet", dot: "bg-warning", text: "text-foreground", explain: "No contact for over 10 minutes. Usually the PC is off or asleep." },
  silent: { label: "Silent", dot: "bg-destructive", text: "text-destructive", explain: "No contact for more than a day." },
};

interface Row extends DeviceHealth {
  status: Status;
  issues: { title: string; detail: string }[];
}

const ago = (date: Date | null) => (date ? `${formatDistanceToNowStrict(date)} ago` : "Never");
const exact = (date: Date | null) => (date ? format(date, "d MMM yyyy, h:mm aaa") : undefined);
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function describe(device: DeviceHealth): Row {
  const status: Status = device.secondsSinceSeen <= ONLINE_SECONDS ? "online" : device.secondsSinceSeen <= DAY_SECONDS ? "quiet" : "silent";
  const issues: Row["issues"] = [];
  const sinceActivity = device.lastActivityAt ? (Date.now() - device.lastActivityAt.getTime()) / 1000 : null;
  if (status === "silent") {
    issues.push({ title: `No contact for ${formatDistanceToNowStrict(device.lastSeen ?? new Date())}`, detail: "The PC may be switched off, retired, offline, or the agent may have been removed. Check that the agent's services are running on it." });
  } else if (!device.lastActivityAt && !device.lastScreenshotAt) {
    issues.push({ title: "Registered, but it has never sent any data", detail: "The agent reached the portal but recorded nothing. Check that someone has signed in to Windows on this PC since it was installed." });
  } else if (sinceActivity == null || sinceActivity > DAY_SECONDS) {
    issues.push({ title: "In contact, but nothing recorded for over a day", detail: `The agent is reaching the portal, yet the last recorded activity was ${ago(device.lastActivityAt).toLowerCase()}. The activity tracker on the PC may have stopped.` });
  }
  if (device.screenshotsNotUploaded > 0) {
    issues.push({ title: `${plural(device.screenshotsNotUploaded, "screenshot image has", "screenshot images have")} not arrived`, detail: "They were recorded over an hour ago but the pictures were never uploaded. They show as \"Not uploaded yet\" in the gallery." });
  }
  if (device.pendingScreenshotSeconds != null) {
    issues.push({ title: "A screenshot interval change is waiting", detail: `The PC has been told to capture every ${formatDuration(device.pendingScreenshotSeconds)} and has not confirmed it yet. It picks this up the next time it is in contact.` });
  }
  if (device.unlinkedLogins > 0) {
    issues.push({ title: `${plural(device.unlinkedLogins, "Windows login is", "Windows logins are")} not linked to an employee`, detail: "Their activity is recorded but belongs to nobody in reports until the login is linked under Settings." });
  }
  return { ...device, status, issues };
}

export default function DevicesHealthPage() {
  const query = useQuery(["agent-device-health"], getDeviceHealth, { staleTime: 30 * 1000, refetchInterval: 60 * 1000 });
  const [filter, setFilter] = useState<Filter>("all");
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const rows = useMemo(() => (query.data ?? []).map(describe), [query.data]);
  const count = (status: Status) => rows.filter((row) => row.status === status).length;
  const attention = rows.filter((row) => row.issues.length > 0).length;
  const needle = text.trim().toLowerCase();
  const shown = rows.filter(
    (row) =>
      (filter === "all" || (filter === "attention" ? row.issues.length > 0 : row.status === filter)) &&
      (!needle || `${row.hostname} ${row.machineId} ${row.lastUser?.name ?? ""}`.toLowerCase().includes(needle))
  );
  const tabs: { value: Filter; label: string; count: number }[] = [
    { value: "all", label: "All", count: rows.length },
    { value: "online", label: "In contact", count: count("online") },
    { value: "quiet", label: "Quiet", count: count("quiet") },
    { value: "silent", label: "Silent", count: count("silent") },
    { value: "attention", label: "Needs attention", count: attention },
  ];

  return (
    <Page className="max-w-none">
      <PageHeader
        title="Devices and agent health"
        description="Every PC that runs the desktop agent, when it last reported, and what needs a look."
        actions={
          <>
            <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 text-sm shadow-none">
              <Link to={SETTINGS_PATH}><Settings className="h-4 w-4" aria-hidden />Link logins to employees</Link>
            </Button>
            <AgentDownloadButton size="sm" className="h-9 text-sm" />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat icon={MonitorSmartphone} tone="indigo" label="Devices" value={query.data ? rows.length : "–"} />
        <Stat icon={Wifi} tone="emerald" label="In contact now" value={query.data ? count("online") : "–"} note="In the last 10 minutes" />
        <Stat icon={MonitorOff} tone="rose" label="Silent" value={query.data ? count("silent") : "–"} note="No contact for over a day" />
        <Stat icon={AlertTriangle} tone="amber" label="Need attention" value={query.data ? attention : "–"} />
      </div>

      <Panel
        title="Devices"
        icon={<IconChip icon={Laptop} tone="cyan" />}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
              <TabsList className="h-9">
                {tabs.map((tab) => (
                  <TabsTrigger key={tab.value} value={tab.value} className="gap-1.5">
                    {tab.label}
                    <span className="tabular-nums text-muted-foreground">{tab.count}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={text} onChange={(event) => setText(event.target.value)} placeholder="PC name or person" aria-label="Search devices" className="h-9 w-48 pl-8 shadow-none" />
            </div>
          </div>
        }
      >
        {query.error ? (
          <Message title="The devices could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        ) : !query.data ? (
          <div className="space-y-3 px-[18px] pb-4">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <Message title="No desktop agent has reported yet" description="Install the agent on your team's PCs. Each one appears here within a few minutes of its first contact." />
        ) : shown.length === 0 ? (
          <p className="px-[18px] pb-5 pt-2 text-sm text-muted-foreground">No devices match.</p>
        ) : (
          <Table className="min-w-[940px]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-[24%] pl-[18px]">Device</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last contact</TableHead>
                <TableHead>Last activity</TableHead>
                <TableHead>Last used by</TableHead>
                <TableHead className="text-right">Last 24 hours</TableHead>
                <TableHead className="pr-[18px]">Attention</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((row) => (
                <TableRow key={row.machineId}>
                  <TableCell className="pl-[18px]">
                    <button
                      type="button"
                      onClick={() => setSelected(row.machineId)}
                      title={`See details for ${row.hostname}`}
                      className="group flex w-full min-w-0 items-center gap-2.5 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <IconChip icon={Laptop} tone={row.status === "silent" ? "slate" : "cyan"} className="h-8 w-8" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium group-hover:text-brand-ink group-hover:underline">{row.hostname}</span>
                        <span className="block truncate font-mono text-[11px] text-muted-foreground" title={row.machineId}>{row.machineId.slice(0, 8)}</span>
                      </span>
                    </button>
                  </TableCell>
                  <TableCell><StatusBadge status={row.status} /></TableCell>
                  <TableCell className="whitespace-nowrap" title={exact(row.lastSeen)}>{ago(row.lastSeen)}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground" title={exact(row.lastActivityAt)}>{ago(row.lastActivityAt)}</TableCell>
                  <TableCell>
                    {row.lastUser ? (
                      <Link to={`${EMPLOYEE_PATH}?person=${encodeURIComponent(row.lastUser.key)}&period=7d`} className="group flex min-w-0 items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <PersonAvatar name={row.lastUser.name} className="h-6 w-6 text-[10px]" />
                        <span className="truncate group-hover:text-brand-ink group-hover:underline">{row.lastUser.name}</span>
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">Nobody yet</span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {formatDuration(row.activeSeconds24h)}
                    <span className="block text-xs text-muted-foreground">{plural(row.screenshots24h, "screenshot", "screenshots")}</span>
                  </TableCell>
                  <TableCell className="pr-[18px]">
                    {row.issues.length === 0 ? (
                      <span className="flex items-center gap-1.5 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-success" aria-hidden />Nothing</span>
                    ) : (
                      <span className="flex items-start gap-1.5 text-sm">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                        <span className="min-w-0">
                          <span className="line-clamp-1" title={row.issues[0].title}>{row.issues[0].title}</span>
                          {row.issues.length > 1 && <span className="block text-xs text-muted-foreground">and {row.issues.length - 1} more</span>}
                        </span>
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <DeviceSheet row={rows.find((row) => row.machineId === selected)} onClose={() => setSelected(null)} />
    </Page>
  );
}

const StatusBadge = ({ status }: { status: Status }) => (
  <Badge variant="outline" className={cn("whitespace-nowrap font-normal shadow-none", STATUS[status].text)} title={STATUS[status].explain}>
    <Dot className={cn("mr-1.5", STATUS[status].dot)} />
    {STATUS[status].label}
  </Badge>
);

/* ---------- One device ---------- */

function DeviceSheet({ row, onClose }: { row?: Row; onClose: () => void }) {
  const query = useQuery(["agent-device-detail", row?.machineId], () => getDeviceDetail(row!.machineId), { enabled: !!row, staleTime: 60 * 1000 });
  return (
    <Sheet open={!!row} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-lg">
        {row && (
          <>
            <SheetHeader className="border-b px-5 py-4 text-left">
              <div className="flex items-center gap-3 pr-6">
                <IconChip icon={Laptop} tone="cyan" className="h-9 w-9" />
                <div className="min-w-0">
                  <SheetTitle className="truncate text-base">{row.hostname}</SheetTitle>
                  <SheetDescription className="truncate font-mono text-xs">{row.machineId}</SheetDescription>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 text-sm">
                <StatusBadge status={row.status} />
                <span className="text-muted-foreground">{STATUS[row.status].explain}</span>
              </div>
            </SheetHeader>

            <div className="space-y-6 px-5 py-4">
              <Section icon={<AlertTriangle className="h-4 w-4" aria-hidden />} title="Needs attention">
                {row.issues.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-success" aria-hidden />Nothing. This PC is reporting as expected.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {row.issues.map((issue) => (
                      <li key={issue.title} className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2.5 text-sm">
                        <p className="font-medium">{issue.title}</p>
                        <p className="mt-0.5 text-muted-foreground">{issue.detail}</p>
                      </li>
                    ))}
                  </ul>
                )}
                {row.unlinkedLogins > 0 && (
                  <Button asChild variant="outline" size="sm" className="mt-3 text-sm"><Link to={SETTINGS_PATH}>Link logins to employees</Link></Button>
                )}
              </Section>

              <Section icon={<Wifi className="h-4 w-4" aria-hidden />} title="Last reports">
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                  <Fact label="Contact with the portal" date={row.lastSeen} />
                  <Fact label="Application activity" date={row.lastActivityAt} />
                  <Fact label="Screenshot" date={row.lastScreenshotAt} />
                  <Fact label="Idle record" date={row.lastIdleAt} />
                  <Fact label="First seen" date={row.firstSeen} />
                  <dt className="text-muted-foreground">Screenshot interval</dt>
                  <dd>{row.screenshotSeconds != null ? `Every ${formatDuration(row.screenshotSeconds)}` : "The agent's own setting"}</dd>
                </dl>
              </Section>

              {query.error ? (
                <Message title="The details could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
              ) : !query.data ? (
                <div className="space-y-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
              ) : (
                <>
                  <Section icon={<BarChart3 className="h-4 w-4" aria-hidden />} title="Active time, last 14 days">
                    <Volume detail={query.data} />
                  </Section>
                  <Section icon={<Users className="h-4 w-4" aria-hidden />} title="Who uses it">
                    {query.data.users.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No activity has been recorded on this PC.</p>
                    ) : (
                      <ul>
                        {query.data.users.map((user) => (
                          <li key={`${user.key}|${user.login}`} className="border-b py-2.5 last:border-b-0">
                            <Link to={`${EMPLOYEE_PATH}?person=${encodeURIComponent(user.key)}&period=7d`} className="group flex items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              <PersonAvatar name={user.name} className="h-8 w-8" />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-baseline justify-between gap-3 text-sm">
                                  <span className="truncate font-medium group-hover:text-brand-ink group-hover:underline">{user.name}</span>
                                  <span className="shrink-0 tabular-nums text-muted-foreground">{formatDuration(user.activeSeconds)}</span>
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                  {user.linked ? user.login : "Not linked to an employee"}, last {ago(user.lastAt).toLowerCase()}
                                </span>
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-2 text-xs text-muted-foreground">Times are active time in the last 14 days.</p>
                  </Section>
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

const Fact = ({ label, date }: { label: string; date: Date | null }) => (
  <>
    <dt className="text-muted-foreground">{label}</dt>
    <dd>{date ? <>{ago(date)}<span className="ml-2 text-xs text-muted-foreground">{exact(date)}</span></> : "Never"}</dd>
  </>
);

const Section = ({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) => (
  <section>
    <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><span className="text-muted-foreground">{icon}</span>{title}</h3>
    {children}
  </section>
);

const volumeConfig = { activeHours: { label: "Active time", color: "var(--brand)" } } satisfies ChartConfig;

function Volume({ detail }: { detail: DeviceDetail }) {
  if (detail.days.every((day) => day.activeHours === 0 && day.screenshots === 0)) {
    return <p className="text-sm text-muted-foreground">Nothing was recorded on this PC in the last 14 days.</p>;
  }
  return (
    <ChartContainer config={volumeConfig} className="aspect-auto h-[170px] w-full">
      <BarChart accessibilityLayer data={detail.days} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
        <YAxis tickLine={false} axisLine={false} tickCount={4} tickFormatter={(hours: number) => `${Math.round(hours * 10) / 10}h`} />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value, _name, item) => (
                <span className="flex w-full flex-col gap-0.5">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-brand" />
                    <span className="text-muted-foreground">Active time</span>
                    <span className="ml-auto pl-3 font-medium tabular-nums">{formatDuration(Number(value) * 3600)}</span>
                  </span>
                  <span className="flex items-center gap-2 pl-[18px]">
                    <span className="text-muted-foreground">Screenshots</span>
                    <span className="ml-auto pl-3 font-medium tabular-nums">{(item.payload as DeviceDetail["days"][number]).screenshots}</span>
                  </span>
                </span>
              )}
            />
          }
        />
        <Bar dataKey="activeHours" fill="var(--color-activeHours)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
      </BarChart>
    </ChartContainer>
  );
}
