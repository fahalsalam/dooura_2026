import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  Monitor,
  Calendar,
  Clock,
  Zap,
  TrendingDown,
  CheckCircle2,
  XCircle,
  LogIn,
  LogOut,
  Coffee,
  Camera,
} from "lucide-react";

import { PRODUCTIVITY_ROWS } from "@/pages/Productivity";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const APP_WEB_SUMMARY = {
  totalActiveTime: "06:48",
  totalInactiveTime: "01:12",
  productiveAppsTime: "05:35",
  unproductiveAppsTime: "01:13",
};

const ACTIVITY_BARS = [
  { name: "Mon", activity: 82, productivity: 74, apps: 6.8 },
  { name: "Tue", activity: 76, productivity: 71, apps: 6.1 },
  { name: "Wed", activity: 89, productivity: 81, apps: 7.2 },
  { name: "Thu", activity: 71, productivity: 66, apps: 5.9 },
  { name: "Fri", activity: 85, productivity: 79, apps: 6.9 },
];

const PRODUCTIVITY_PIE = [
  { name: "Productive", value: 72, color: "#22c55e" },
  { name: "Neutral", value: 18, color: "#94a3b8" },
  { name: "Unproductive", value: 10, color: "#ef4444" },
];

const TIME_IN_APPS_PIE = [
  { name: "VS Code", value: 32, color: "#4F46E5" },
  { name: "Jira", value: 17, color: "#8b5cf6" },
  { name: "Slack", value: 21, color: "#f59e0b" },
  { name: "YouTube", value: 8, color: "#ef4444" },
  { name: "Browser", value: 22, color: "#8B5CF6" },
];

const LOGIN_EVENTS = [
  { time: "08:56", event: "Login", ip: "10.1.1.34", status: "Success", type: "login" },
  { time: "12:29", event: "Break Start", ip: "10.1.1.34", status: "Tracked", type: "break" },
  { time: "13:02", event: "Break End", ip: "10.1.1.34", status: "Tracked", type: "break" },
  { time: "17:03", event: "Logout", ip: "10.1.1.34", status: "Success", type: "logout" },
];

const APP_ACTIVITIES = [
  { app: "VS Code", category: "Productive", active: "02:12", inactive: "00:10", pct: 72 },
  { app: "Jira", category: "Productive", active: "01:08", inactive: "00:06", pct: 58 },
  { app: "YouTube", category: "Unproductive", active: "00:31", inactive: "00:09", pct: 23 },
  { app: "Slack", category: "Productive", active: "01:24", inactive: "00:11", pct: 65 },
];

const WEB_ACTIVITIES = [
  { website: "github.com", category: "Productive", active: "01:42", inactive: "00:08", pct: 78 },
  { website: "docs.google.com", category: "Productive", active: "00:58", inactive: "00:07", pct: 66 },
  { website: "news.site", category: "Unproductive", active: "00:22", inactive: "00:06", pct: 20 },
  { website: "stackoverflow.com", category: "Productive", active: "01:05", inactive: "00:05", pct: 68 },
];

const SCREENSHOTS = [
  { capturedAt: "09:15", app: "VS Code", activityScore: 88, note: "Coding session", imageUrl: "/assets/icon.png" },
  { capturedAt: "10:45", app: "Jira", activityScore: 75, note: "Task update", imageUrl: "/assets/icon.png" },
  { capturedAt: "14:08", app: "Browser", activityScore: 69, note: "Research work", imageUrl: "/assets/icon.png" },
  { capturedAt: "16:31", app: "Slack", activityScore: 81, note: "Team sync", imageUrl: "/assets/icon.png" },
];

function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
}

function StatCard({
  icon: Icon,
  label,
  value,
  iconBg,
  iconColor,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  iconBg: string;
  iconColor: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-sm">
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
        <Icon className={`h-4 w-4 ${iconColor}`} />
      </div>
      <div>
        <p className="text-[10px] font-medium text-muted-foreground">{label}</p>
        <p className="text-sm font-bold text-foreground">{value}</p>
      </div>
    </div>
  );
}

function CategoryBadge({ category }: { category: string }) {
  const productive = category === "Productive";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
      productive
        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
        : "bg-red-50 text-red-700 border-red-200"
    }`}>
      {productive ? <CheckCircle2 className="h-2.5 w-2.5" /> : <XCircle className="h-2.5 w-2.5" />}
      {category}
    </span>
  );
}

function ActivityBar({ pct, productive }: { pct: number; productive: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full ${productive ? "bg-emerald-400" : "bg-red-400"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-7 text-right text-[10px] text-muted-foreground">{pct}%</span>
    </div>
  );
}

function LoginEventIcon({ type }: { type: string }) {
  if (type === "login") return <LogIn className="h-3.5 w-3.5 text-emerald-600" />;
  if (type === "logout") return <LogOut className="h-3.5 w-3.5 text-red-500" />;
  return <Coffee className="h-3.5 w-3.5 text-amber-500" />;
}

export default function ProductivityDetailsPage() {
  const navigate = useNavigate();
  const { userId } = useParams();

  const selectedUser = useMemo(
    () => PRODUCTIVITY_ROWS.find((row) => row.id === userId),
    [userId]
  );

  if (!selectedUser) {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-3">
        <p className="text-sm text-muted-foreground">User record not found.</p>
        <button
          className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted"
          onClick={() => navigate("/app/productivity")}
        >
          Back to Productivity
        </button>
      </div>
    );
  }

  return (
    <div className="px-4 md:px-5 pb-4 space-y-4">

      {/* Hero header */}
      <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-card px-5 py-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow">
            {getInitials(selectedUser.user)}
          </div>
          <div>
            <h1 className="text-base font-bold text-foreground">{selectedUser.user}</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><Monitor className="h-3 w-3" /> {selectedUser.device}</span>
              <span className="text-muted-foreground">|</span>
              <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {selectedUser.date}</span>
              <span className="text-muted-foreground">|</span>
              <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {selectedUser.workScheduled}</span>
            </div>
          </div>
        </div>
        <button
          className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted transition-colors"
          onClick={() => navigate("/app/productivity")}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="login-events">
        <TabsList className="h-9 bg-muted/80">
          <TabsTrigger value="login-events" className="text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">
            Login Events
          </TabsTrigger>
          <TabsTrigger value="app-activity" className="text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">
            App Activity
          </TabsTrigger>
          <TabsTrigger value="web-activity" className="text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">
            Web Activity
          </TabsTrigger>
          <TabsTrigger value="screenshots" className="text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">
            Screenshots
          </TabsTrigger>
        </TabsList>

        {/* â”€â”€ LOGIN EVENTS â”€â”€ */}
        <TabsContent value="login-events" className="mt-3 space-y-3">
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="border-b border-border px-4 py-3">
              <p className="text-sm font-semibold text-foreground">Session Timeline</p>
              <p className="text-xs text-muted-foreground">All login, logout and break events for the day.</p>
            </div>
            <div className="divide-y divide-gray-50">
              {LOGIN_EVENTS.map((event, index) => (
                <div key={`${event.time}-${index}`} className="flex items-center gap-4 px-4 py-3">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted border border-border">
                    <LoginEventIcon type={event.type} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground">{event.event}</p>
                    <p className="text-[10px] text-muted-foreground">{event.ip}</p>
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">{event.time}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    event.status === "Success"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-indigo-50 text-indigo-700 border-indigo-200"
                  }`}>{event.status}</span>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* â”€â”€ APP ACTIVITY â”€â”€ */}
        <TabsContent value="app-activity" className="mt-3 space-y-3">
          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard icon={Clock}        label="Total Active"       value={APP_WEB_SUMMARY.totalActiveTime}      iconBg="bg-indigo-50"    iconColor="text-indigo-600" />
            <StatCard icon={TrendingDown} label="Total Inactive"     value={APP_WEB_SUMMARY.totalInactiveTime}   iconBg="bg-rose-50"    iconColor="text-rose-500" />
            <StatCard icon={Zap}          label="Productive Apps"    value={APP_WEB_SUMMARY.productiveAppsTime}  iconBg="bg-emerald-50" iconColor="text-emerald-600" />
            <StatCard icon={XCircle}      label="Unproductive Apps"  value={APP_WEB_SUMMARY.unproductiveAppsTime} iconBg="bg-amber-50"  iconColor="text-amber-600" />
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {/* Activity & Productivity bar */}
            <div className="col-span-2 rounded-xl border border-border bg-card p-4 shadow-sm">
              <p className="mb-1 text-sm font-semibold text-foreground">Activity & Productivity</p>
              <p className="mb-3 text-[11px] text-muted-foreground">Weekly trend â€” activity vs productivity %</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ACTIVITY_BARS} barCategoryGap="28%">
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e5e7eb" }} />
                    <Legend iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="activity"     fill="#4F46E5" name="Activity %"     radius={[4, 4, 0, 0]} />
                    <Bar dataKey="productivity" fill="#22c55e" name="Productivity %" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Time in apps pie */}
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <p className="mb-1 text-sm font-semibold text-foreground">Time in Apps</p>
              <p className="mb-2 text-[11px] text-muted-foreground">Usage share by application</p>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={TIME_IN_APPS_PIE} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} stroke="none">
                      {TIME_IN_APPS_PIE.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => [`${v}%`, "Usage"]} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1">
                {TIME_IN_APPS_PIE.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-[10px]">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="text-muted-foreground">{item.name}</span>
                    </div>
                    <span className="font-semibold text-foreground">{item.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Productivity pie + table */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <p className="mb-1 text-sm font-semibold text-foreground">Productivity Split</p>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={PRODUCTIVITY_PIE} dataKey="value" nameKey="name" innerRadius={34} outerRadius={58} stroke="none">
                      {PRODUCTIVITY_PIE.map((e) => <Cell key={e.name} fill={e.color} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => [`${v}%`, ""]} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-1 space-y-1">
                {PRODUCTIVITY_PIE.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-[10px]">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="text-muted-foreground">{item.name}</span>
                    </div>
                    <span className="font-semibold text-foreground">{item.value}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="col-span-2 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
              <div className="border-b border-border px-4 py-3">
                <p className="text-sm font-semibold text-foreground">Application Usage</p>
              </div>
              <Table className="text-xs">
                <TableHeader>
                  <TableRow className="bg-muted">
                    <TableHead className="h-8 px-4 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">App</TableHead>
                    <TableHead className="h-8 px-4 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Category</TableHead>
                    <TableHead className="h-8 px-4 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Active</TableHead>
                    <TableHead className="h-8 px-4 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Inactive</TableHead>
                    <TableHead className="h-8 px-4 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Usage</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {APP_ACTIVITIES.map((item, i) => (
                    <TableRow key={i} className="border-gray-50 hover:bg-muted/50">
                      <TableCell className="px-4 py-2.5 font-medium text-foreground">{item.app}</TableCell>
                      <TableCell className="px-4 py-2.5"><CategoryBadge category={item.category} /></TableCell>
                      <TableCell className="px-4 py-2.5 font-mono text-emerald-600">{item.active}</TableCell>
                      <TableCell className="px-4 py-2.5 font-mono text-muted-foreground">{item.inactive}</TableCell>
                      <TableCell className="px-4 py-2.5 w-32"><ActivityBar pct={item.pct} productive={item.category === "Productive"} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        {/* â”€â”€ WEB ACTIVITY â”€â”€ */}
        <TabsContent value="web-activity" className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard icon={Clock}        label="Total Active"       value={APP_WEB_SUMMARY.totalActiveTime}      iconBg="bg-indigo-50"    iconColor="text-indigo-600" />
            <StatCard icon={TrendingDown} label="Total Inactive"     value={APP_WEB_SUMMARY.totalInactiveTime}   iconBg="bg-rose-50"    iconColor="text-rose-500" />
            <StatCard icon={Zap}          label="Productive Sites"   value={APP_WEB_SUMMARY.productiveAppsTime}  iconBg="bg-emerald-50" iconColor="text-emerald-600" />
            <StatCard icon={XCircle}      label="Unproductive Sites" value={APP_WEB_SUMMARY.unproductiveAppsTime} iconBg="bg-amber-50"  iconColor="text-amber-600" />
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <p className="mb-1 text-sm font-semibold text-foreground">Weekly Web Activity</p>
            <p className="mb-3 text-[11px] text-muted-foreground">Activity vs productivity % across the week</p>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ACTIVITY_BARS} barCategoryGap="28%">
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e5e7eb" }} />
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="activity"     fill="#8B5CF6" name="Activity %"     radius={[4, 4, 0, 0]} />
                  <Bar dataKey="productivity" fill="#8b5cf6" name="Productivity %" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="border-b border-border px-4 py-3">
              <p className="text-sm font-semibold text-foreground">Website Usage</p>
            </div>
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="bg-muted">
                  <TableHead className="h-8 px-4 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Website</TableHead>
                  <TableHead className="h-8 px-4 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Category</TableHead>
                  <TableHead className="h-8 px-4 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Active</TableHead>
                  <TableHead className="h-8 px-4 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Inactive</TableHead>
                  <TableHead className="h-8 px-4 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Usage</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {WEB_ACTIVITIES.map((item, i) => (
                  <TableRow key={i} className="border-gray-50 hover:bg-muted/50">
                    <TableCell className="px-4 py-2.5 font-medium text-foreground">{item.website}</TableCell>
                    <TableCell className="px-4 py-2.5"><CategoryBadge category={item.category} /></TableCell>
                    <TableCell className="px-4 py-2.5 font-mono text-emerald-600">{item.active}</TableCell>
                    <TableCell className="px-4 py-2.5 font-mono text-muted-foreground">{item.inactive}</TableCell>
                    <TableCell className="px-4 py-2.5 w-32"><ActivityBar pct={item.pct} productive={item.category === "Productive"} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* â”€â”€ SCREENSHOTS â”€â”€ */}
        <TabsContent value="screenshots" className="mt-3">
          <div className="mb-3 flex items-center gap-2">
            <Camera className="h-4 w-4 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">{SCREENSHOTS.length} screenshots captured today</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {SCREENSHOTS.map((item, index) => (
              <div
                key={`${item.capturedAt}-${index}`}
                className="group overflow-hidden rounded-xl border border-border bg-card shadow-sm hover:shadow-md transition-shadow"
              >
                {/* Thumbnail */}
                <div className="relative h-36 w-full overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200">
                  <img
                    src={item.imageUrl}
                    alt={`Screenshot at ${item.capturedAt}`}
                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                  />
                  {/* Time stamp overlay */}
                  <div className="absolute bottom-2 left-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-mono text-white">
                    {item.capturedAt}
                  </div>
                  {/* Score badge */}
                  <div className={`absolute right-2 top-2 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                    item.activityScore >= 80
                      ? "bg-emerald-500 text-white"
                      : item.activityScore >= 65
                      ? "bg-amber-400 text-white"
                      : "bg-red-500 text-white"
                  }`}>
                    {item.activityScore}%
                  </div>
                </div>

                {/* Info */}
                <div className="px-3 py-2.5 space-y-1">
                  <p className="text-xs font-semibold text-foreground">{item.app}</p>
                  <p className="text-[10px] text-muted-foreground line-clamp-1">{item.note}</p>
                  <div className="flex items-center gap-1 pt-0.5">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${
                          item.activityScore >= 80 ? "bg-emerald-400" : item.activityScore >= 65 ? "bg-amber-400" : "bg-red-400"
                        }`}
                        style={{ width: `${item.activityScore}%` }}
                      />
                    </div>
                    <span className="text-[9px] text-muted-foreground">{item.activityScore}%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
