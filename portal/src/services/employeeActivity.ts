// Employee activity screen: one person's monitored work over a period. Company admins only.
import { addDays, format } from "date-fns";
import { parseUtc } from "@/lib/utcDate";
import { apiClient } from "./api-client";
import type { TaskActivityScreenshot } from "./taskActivity";

/** 0 unproductive, 1 neutral, 2 productive. */
export type Rating = 0 | 1 | 2;
export type TimelineKind = "task" | "notask" | "idle" | "away";

export interface EmployeeSummary {
  name: string;
  logins: string[];
  devices: string[];
  activeSeconds: number;
  taskSeconds: number;
  productiveSeconds: number;
  neutralSeconds: number;
  unproductiveSeconds: number;
  /** No keyboard or mouse, inside the working day. */
  idleSeconds: number;
  /** Locked, disconnected or screen off, inside the working day. */
  awaySeconds: number;
  firstAt: Date | null;
  lastAt: Date | null;
  apps: number;
  screenshots: number;
}
export interface EmployeeDay {
  day: string;
  label: string;
  productiveHours: number;
  neutralHours: number;
  unproductiveHours: number;
  idleHours: number;
}
export interface TimelineBlock {
  kind: TimelineKind;
  start: Date;
  end: Date;
  label: string | null;
  seconds: number;
}
export interface EmployeeApp {
  name: string;
  activeSeconds: number;
  category: string;
  rating: Rating;
  color: string;
  icon: string | null;
}
export interface EmployeeSite {
  domain: string;
  visits: number;
  pages: number;
  lastVisitAt: Date | null;
  category: string;
  rating: Rating;
  color: string;
}
export interface EmployeeTitle {
  app: string;
  title: string;
  activeSeconds: number;
}
export interface EmployeeActivity {
  summary: EmployeeSummary | null;
  days: EmployeeDay[];
  timeline: TimelineBlock[];
  apps: EmployeeApp[];
  sites: EmployeeSite[];
  titles: EmployeeTitle[];
}

/** "u:12" for an employee, "l:PC\\name" for a Windows login that is not linked to one. */
export type PersonKey = string;
export interface LocalRange {
  /** First and last local day, "yyyy-MM-dd", both included. */
  from: string;
  to: string;
}

const num = (value: unknown) => Number(value) || 0;
const rating = (value: unknown): Rating => (value === 0 || value === 2 ? value : 1);
const hex = (value: unknown) => (typeof value === "string" && /^#[0-9a-f]{3,8}$/i.test(value) ? value : "#9ca3af");
const csv = (value: unknown) => (typeof value === "string" ? value.split(", ").filter(Boolean) : []);

function params(person: PersonKey, range: LocalRange) {
  const from = new Date(`${range.from}T00:00:00`);
  const to = addDays(new Date(`${range.to}T00:00:00`), 1);
  const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), tzOffsetMinutes: String(-new Date().getTimezoneOffset()) });
  if (person.startsWith("u:")) query.set("userId", person.slice(2));
  else query.set("windowsLogin", person.slice(2));
  return query;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** One entry per local day of the range; days without rows are zero. */
function mapDays(rows: any[] | undefined, range: LocalRange): EmployeeDay[] {
  const byDay = new Map<string, any>((rows ?? []).map((row: any) => [String(row.day).slice(0, 10), row]));
  const days: EmployeeDay[] = [];
  for (let date = new Date(`${range.from}T00:00:00`); format(date, "yyyy-MM-dd") <= range.to; date = addDays(date, 1)) {
    const day = format(date, "yyyy-MM-dd");
    const row = byDay.get(day);
    days.push({
      day,
      label: format(date, "EEE d"),
      productiveHours: num(row?.productiveSeconds) / 3600,
      neutralHours: num(row?.neutralSeconds) / 3600,
      unproductiveHours: num(row?.unproductiveSeconds) / 3600,
      idleHours: num(row?.idleSeconds) / 3600,
    });
  }
  return days;
}
const mapApps = (rows: any[] | undefined): EmployeeApp[] =>
  (rows ?? []).map((row: any) => ({
    name: row.applicationName,
    activeSeconds: num(row.activeSeconds),
    category: row.categoryName || "Uncategorized",
    rating: rating(row.rating),
    color: hex(row.categoryColor),
    // Only plain base64 goes into the URL, so nothing else can ride along.
    icon: row.iconBase64 && /^[A-Za-z0-9+/]+=*$/.test(row.iconBase64) ? `data:image/png;base64,${row.iconBase64}` : null,
  }));
const mapSites = (rows: any[] | undefined): EmployeeSite[] =>
  (rows ?? []).map((row: any) => ({
    domain: row.domain,
    visits: num(row.visits),
    pages: num(row.pages),
    lastVisitAt: parseUtc(row.lastVisitAt),
    category: row.categoryName || "Uncategorized",
    rating: rating(row.rating),
    color: hex(row.categoryColor),
  }));

export interface OverviewSummary {
  activeSeconds: number;
  taskSeconds: number;
  productiveSeconds: number;
  neutralSeconds: number;
  unproductiveSeconds: number;
  /** Time in programs no productivity rule covers. */
  uncategorizedSeconds: number;
  idleSeconds: number;
  /** People with activity in the period. */
  people: number;
  employees: number;
  onlineNow: number;
  screenshots: number;
  devices: number;
  devicesReporting: number;
  unlinkedLogins: number;
}
export interface OverviewPerson {
  key: PersonKey;
  name: string;
  /** false = a Windows login nobody has linked to an employee yet. */
  linked: boolean;
  activeSeconds: number;
  taskSeconds: number;
  productiveSeconds: number;
  unproductiveSeconds: number;
  idleSeconds: number;
  screenshots: number;
  lastAt: Date | null;
}
export interface MonitoringOverview {
  summary: OverviewSummary;
  days: EmployeeDay[];
  people: OverviewPerson[];
  apps: EmployeeApp[];
  sites: EmployeeSite[];
}

export async function getMonitoringOverview(range: LocalRange): Promise<MonitoringOverview> {
  const from = new Date(`${range.from}T00:00:00`);
  const to = addDays(new Date(`${range.to}T00:00:00`), 1);
  const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), tzOffsetMinutes: String(-new Date().getTimezoneOffset()) });
  const response = await apiClient.get<{ data: any }>(`/agent-admin/overview?${query.toString()}`);
  const data = response.data.data ?? {};
  const s = data.summary ?? {};
  return {
    summary: {
      activeSeconds: num(s.activeSeconds),
      taskSeconds: num(s.taskSeconds),
      productiveSeconds: num(s.productiveSeconds),
      neutralSeconds: num(s.neutralSeconds),
      unproductiveSeconds: num(s.unproductiveSeconds),
      uncategorizedSeconds: num(s.uncategorizedSeconds),
      idleSeconds: num(s.idleSeconds),
      people: num(s.people),
      employees: num(s.employees),
      onlineNow: num(s.onlineNow),
      screenshots: num(s.screenshots),
      devices: num(s.devices),
      devicesReporting: num(s.devicesReporting),
      unlinkedLogins: num(s.unlinkedLogins),
    },
    days: mapDays(data.days, range),
    people: (data.people ?? []).map((row: any) => ({
      key: row.userId != null ? `u:${row.userId}` : `l:${row.windowsLogin ?? ""}`,
      name: row.userName || row.windowsLogin || "Unknown login",
      linked: row.userId != null,
      activeSeconds: num(row.activeSeconds),
      taskSeconds: num(row.taskSeconds),
      productiveSeconds: num(row.productiveSeconds),
      unproductiveSeconds: num(row.unproductiveSeconds),
      idleSeconds: num(row.idleSeconds),
      screenshots: num(row.screenshots),
      lastAt: parseUtc(row.lastAt),
    })),
    apps: mapApps(data.apps),
    sites: mapSites(data.sites),
  };
}

export async function getEmployeeActivity(person: PersonKey, range: LocalRange): Promise<EmployeeActivity> {
  const response = await apiClient.get<{ data: any }>(`/agent-admin/employee?${params(person, range).toString()}`);
  const data = response.data.data ?? {};
  const s = data.summary;
  return {
    summary: s
      ? {
          name: s.name || "Unknown",
          logins: csv(s.logins),
          devices: csv(s.devices),
          activeSeconds: num(s.activeSeconds),
          taskSeconds: num(s.taskSeconds),
          productiveSeconds: num(s.productiveSeconds),
          neutralSeconds: num(s.neutralSeconds),
          unproductiveSeconds: num(s.unproductiveSeconds),
          idleSeconds: num(s.idleSeconds),
          awaySeconds: num(s.awaySeconds),
          firstAt: parseUtc(s.firstAt),
          lastAt: parseUtc(s.lastAt),
          apps: num(s.apps),
          screenshots: num(s.screenshots),
        }
      : null,
    days: mapDays(data.days, range),
    timeline: (data.timeline ?? []).flatMap((row: any) => {
      const start = parseUtc(row.startAt);
      const end = parseUtc(row.endAt);
      const kind = row.kind as TimelineKind;
      return start && end && ["task", "notask", "idle", "away"].includes(kind) ? [{ kind, start, end, label: row.label ?? null, seconds: num(row.seconds) }] : [];
    }),
    apps: mapApps(data.apps),
    sites: mapSites(data.sites),
    titles: (data.titles ?? []).map((row: any) => ({ app: row.applicationName, title: row.windowTitle ?? "", activeSeconds: num(row.activeSeconds) })),
  };
}

export const EMPLOYEE_SCREENSHOT_PAGE = 12;

export async function getEmployeeScreenshots(person: PersonKey, range: LocalRange, page: number): Promise<TaskActivityScreenshot[]> {
  const query = params(person, range);
  query.delete("tzOffsetMinutes");
  query.set("page", String(page));
  query.set("pageSize", String(EMPLOYEE_SCREENSHOT_PAGE));
  const response = await apiClient.get<{ data: TaskActivityScreenshot[] }>(`/agent-admin/employee/screenshots?${query.toString()}`);
  return response.data.data ?? [];
}

/* ---------- Applications and websites screen ---------- */

export interface AppListEntry extends EmployeeApp {
  executable: string;
  people: number;
  /** false = no productivity rule covers this program. */
  hasRule: boolean;
  lastUsedAt: Date | null;
}
export interface SiteListEntry extends EmployeeSite {
  people: number;
  hasRule: boolean;
}
export interface UsageDetail {
  people: { key: PersonKey; name: string; amount: number; lastAt: Date | null }[];
  /** Window titles for a program, page titles for a website. */
  items: { name: string; amount: number; lastAt: Date | null }[];
}

function rangeQuery(range: LocalRange, extra?: Record<string, string>) {
  const from = new Date(`${range.from}T00:00:00`);
  const to = addDays(new Date(`${range.to}T00:00:00`), 1);
  return new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), ...extra }).toString();
}

export async function getAppsList(range: LocalRange): Promise<AppListEntry[]> {
  const response = await apiClient.get<{ data: any[] }>(`/agent-admin/apps?${rangeQuery(range)}`);
  const rows = response.data.data ?? [];
  return mapApps(rows).map((app, index) => ({
    ...app,
    executable: rows[index].executableName ?? "",
    people: num(rows[index].people),
    hasRule: !!rows[index].hasRule,
    lastUsedAt: parseUtc(rows[index].lastUsedAt),
  }));
}

export async function getSitesList(range: LocalRange): Promise<SiteListEntry[]> {
  const response = await apiClient.get<{ data: any[] }>(`/agent-admin/sites?${rangeQuery(range)}`);
  const rows = response.data.data ?? [];
  return mapSites(rows).map((site, index) => ({ ...site, people: num(rows[index].people), hasRule: !!rows[index].hasRule }));
}

function mapDetail(rows: any[] | undefined): UsageDetail {
  const detail: UsageDetail = { people: [], items: [] };
  for (const row of rows ?? []) {
    const entry = { name: row.name || row.windowsLogin || "Unknown", amount: num(row.amount), lastAt: parseUtc(row.lastAt) };
    if (row.kind === "person") detail.people.push({ ...entry, key: row.userId != null ? `u:${row.userId}` : `l:${row.windowsLogin ?? ""}` });
    else detail.items.push(entry);
  }
  return detail;
}

export const getAppDetail = async (range: LocalRange, applicationName: string): Promise<UsageDetail> =>
  mapDetail((await apiClient.get<{ data: any[] }>(`/agent-admin/apps/detail?${rangeQuery(range, { applicationName })}`)).data.data);

export const getSiteDetail = async (range: LocalRange, domain: string): Promise<UsageDetail> =>
  mapDetail((await apiClient.get<{ data: any[] }>(`/agent-admin/sites/detail?${rangeQuery(range, { domain })}`)).data.data);

/* ---------- Productivity screen ---------- */

export interface ProductivityPerson {
  key: PersonKey;
  name: string;
  /** false = a Windows login nobody has linked to an employee yet. */
  linked: boolean;
  department: string | null;
  teams: string[];
  activeSeconds: number;
  productiveSeconds: number;
  neutralSeconds: number;
  unproductiveSeconds: number;
  /** Part of the neutral time: programs no rule covers. */
  uncategorizedSeconds: number;
}
export interface ProductivityCategory {
  id: number;
  name: string;
  rating: Rating;
  color: string;
  appRules: number;
  siteRules: number;
  /** Active time in the period in programs this category covers. */
  activeSeconds: number;
}
export type RuleKind = "app" | "site";
export interface ProductivityRule {
  id: number;
  categoryId: number;
  kind: RuleKind;
  /** An executable file name for a program, a domain for a website. */
  pattern: string;
}
export interface ProductivityTask {
  /** null = the time with no task timer running. */
  id: string | null;
  name: string;
  project: string | null;
  people: number;
  activeSeconds: number;
  productiveSeconds: number;
  neutralSeconds: number;
  unproductiveSeconds: number;
  uncategorizedSeconds: number;
}
export interface Productivity {
  days: EmployeeDay[];
  people: ProductivityPerson[];
  categories: ProductivityCategory[];
  tasks: ProductivityTask[];
}

export async function getProductivity(range: LocalRange): Promise<Productivity> {
  const query = rangeQuery(range, { tzOffsetMinutes: String(-new Date().getTimezoneOffset()) });
  const data = (await apiClient.get<{ data: any }>(`/agent-admin/productivity?${query}`)).data.data ?? {};
  return {
    days: mapDays(data.days, range),
    people: (data.people ?? []).map((row: any) => ({
      key: row.userId != null ? `u:${row.userId}` : `l:${row.windowsLogin ?? ""}`,
      name: row.userName || row.windowsLogin || "Unknown login",
      linked: row.userId != null,
      department: row.department || null,
      teams: typeof row.teams === "string" ? row.teams.split("|").filter(Boolean) : [],
      activeSeconds: num(row.activeSeconds),
      productiveSeconds: num(row.productiveSeconds),
      neutralSeconds: num(row.neutralSeconds),
      unproductiveSeconds: num(row.unproductiveSeconds),
      uncategorizedSeconds: num(row.uncategorizedSeconds),
    })),
    tasks: (data.tasks ?? []).map((row: any) => ({
      id: row.taskId ?? null,
      name: row.taskName || (row.taskId != null ? `Task ${row.taskId}` : "No task running"),
      project: row.projectName || null,
      people: num(row.people),
      activeSeconds: num(row.activeSeconds),
      productiveSeconds: num(row.productiveSeconds),
      neutralSeconds: num(row.neutralSeconds),
      unproductiveSeconds: num(row.unproductiveSeconds),
      uncategorizedSeconds: num(row.uncategorizedSeconds),
    })),
    categories: (data.categories ?? []).map((row: any) => ({
      id: num(row.categoryId),
      name: row.name ?? "",
      rating: rating(row.rating),
      color: hex(row.color),
      appRules: num(row.appRules),
      siteRules: num(row.siteRules),
      activeSeconds: num(row.activeSeconds),
    })),
  };
}

export async function getProductivityRules(): Promise<ProductivityRule[]> {
  const rows = (await apiClient.get<{ data: any[] }>("/agent-admin/productivity/rules")).data.data ?? [];
  return rows.map((row: any) => ({ id: num(row.ruleId), categoryId: num(row.categoryId), kind: row.matchType === 1 ? "site" : "app", pattern: row.pattern ?? "" }));
}

/** The API's own words for a refused save, when it sent any. */
async function saved<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (error: any) {
    const body = error?.response?.data;
    const message = body?.errors?.[0] ?? body?.message;
    throw typeof message === "string" && message ? new Error(message) : error;
  }
}

export const saveCategory = (category: { id?: number; name: string; rating: Rating; color: string }) =>
  saved(apiClient.post("/agent-admin/productivity/categories", { categoryId: category.id, name: category.name, rating: category.rating, color: category.color }));

export const deleteCategory = (id: number) => saved(apiClient.delete(`/agent-admin/productivity/categories/${id}`));

/** Puts a program or website in a category; one that already has a rule is moved. */
export const saveRule = (rule: { kind: RuleKind; pattern: string; categoryId: number }) =>
  saved(apiClient.post("/agent-admin/productivity/rules", { matchType: rule.kind === "site" ? 1 : 0, pattern: rule.pattern, categoryId: rule.categoryId }));

export const deleteRule = (id: number) => saved(apiClient.delete(`/agent-admin/productivity/rules/${id}`));

/* ---------- Screenshots gallery ---------- */

export interface GalleryPerson {
  key: PersonKey;
  name: string;
  linked: boolean;
  screenshots: number;
  /** Taken while a task timer was running. */
  taskScreenshots: number;
  lastAt: Date | null;
}
export interface GalleryShot {
  id: number;
  takenAt: Date | null;
  caption: string;
  /** false while the agent has not uploaded the image yet. */
  hasImage: boolean;
  personKey: PersonKey;
  personName: string;
  task: string | null;
  device: string | null;
}
export const GALLERY_PAGE = 24;

export async function getScreenshotPeople(range: LocalRange): Promise<GalleryPerson[]> {
  const rows = (await apiClient.get<{ data: any[] }>(`/agent-admin/screenshots/people?${rangeQuery(range)}`)).data.data ?? [];
  return rows.map((row: any) => ({
    key: row.userId != null ? `u:${row.userId}` : `l:${row.windowsLogin ?? ""}`,
    name: row.userName || row.windowsLogin || "Unknown login",
    linked: row.userId != null,
    screenshots: num(row.screenshots),
    taskScreenshots: num(row.taskScreenshots),
    lastAt: parseUtc(row.lastAt),
  }));
}

/** Newest first. `person` narrows to one employee or unlinked login; `search` to a window title or task. */
export async function getScreenshots(range: LocalRange, filter: { person?: PersonKey; search?: string }, page: number): Promise<GalleryShot[]> {
  const extra: Record<string, string> = { page: String(page), pageSize: String(GALLERY_PAGE) };
  if (filter.person?.startsWith("u:")) extra.userId = filter.person.slice(2);
  else if (filter.person) extra.windowsLogin = filter.person.slice(2);
  if (filter.search) extra.search = filter.search;
  const rows = (await apiClient.get<{ data: any[] }>(`/agent-admin/screenshots?${rangeQuery(range, extra)}`)).data.data ?? [];
  return rows.map((row: any) => ({
    id: num(row.screenshotId),
    takenAt: parseUtc(row.takenAt),
    caption: row.windowCaption ?? "",
    hasImage: !!row.hasImage,
    personKey: row.userId != null ? `u:${row.userId}` : `l:${row.windowsLogin ?? ""}`,
    personName: row.userName || row.windowsLogin || "Unknown login",
    task: row.taskName || null,
    device: row.device || null,
  }));
}

/* ---------- Devices and agent health ---------- */

export interface DeviceHealth {
  machineId: string;
  hostname: string;
  firstSeen: Date | null;
  lastSeen: Date | null;
  /** Since the agent last contacted the portal, by the server's clock. */
  secondsSinceSeen: number;
  screenshotSeconds: number | null;
  /** An interval the PC has been sent but has not confirmed. */
  pendingScreenshotSeconds: number | null;
  lastActivityAt: Date | null;
  activeSeconds24h: number;
  logins: number;
  lastScreenshotAt: Date | null;
  screenshots24h: number;
  /** Recorded over an hour ago and the image has still not arrived. */
  screenshotsNotUploaded: number;
  lastIdleAt: Date | null;
  lastUser: { key: PersonKey; name: string; linked: boolean } | null;
  unlinkedLogins: number;
}
export interface DeviceDetail {
  users: { key: PersonKey; name: string; linked: boolean; login: string; activeSeconds: number; lastAt: Date | null }[];
  /** The last 14 local days, oldest first; days with nothing are zero. */
  days: { day: string; label: string; activeHours: number; screenshots: number }[];
}

export async function getDeviceHealth(): Promise<DeviceHealth[]> {
  const rows = (await apiClient.get<{ data: any[] }>("/agent-admin/devices/health")).data.data ?? [];
  return rows.map((row: any) => ({
    machineId: row.machineId,
    hostname: row.hostname || "Unnamed PC",
    firstSeen: parseUtc(row.firstSeen),
    lastSeen: parseUtc(row.lastSeen),
    secondsSinceSeen: num(row.secondsSinceSeen),
    screenshotSeconds: row.appliedScreenshotSeconds ?? null,
    pendingScreenshotSeconds: row.pendingScreenshotSeconds ?? null,
    lastActivityAt: parseUtc(row.lastActivityAt),
    activeSeconds24h: num(row.activeSeconds24h),
    logins: num(row.logins),
    lastScreenshotAt: parseUtc(row.lastScreenshotAt),
    screenshots24h: num(row.screenshots24h),
    screenshotsNotUploaded: num(row.screenshotsNotUploaded),
    lastIdleAt: parseUtc(row.lastIdleAt),
    lastUser: row.lastLogin
      ? { key: row.lastUserId != null ? `u:${row.lastUserId}` : `l:${row.lastLogin}`, name: row.lastUserName || row.lastLogin, linked: row.lastUserId != null }
      : null,
    unlinkedLogins: num(row.unlinkedLogins),
  }));
}

export async function getDeviceDetail(machineId: string): Promise<DeviceDetail> {
  const query = new URLSearchParams({ machineId, tzOffsetMinutes: String(-new Date().getTimezoneOffset()) });
  const rows = (await apiClient.get<{ data: any[] }>(`/agent-admin/devices/detail?${query.toString()}`)).data.data ?? [];
  const byDay = new Map<string, any>(rows.filter((row: any) => row.kind === "day").map((row: any) => [String(row.day).slice(0, 10), row]));
  const days: DeviceDetail["days"] = [];
  for (let offset = 13; offset >= 0; offset--) {
    const date = addDays(new Date(), -offset);
    const day = format(date, "yyyy-MM-dd");
    days.push({ day, label: format(date, "d MMM"), activeHours: num(byDay.get(day)?.activeSeconds) / 3600, screenshots: num(byDay.get(day)?.screenshots) });
  }
  return {
    users: rows.filter((row: any) => row.kind === "user").map((row: any) => ({
      key: row.userId != null ? `u:${row.userId}` : `l:${row.windowsLogin ?? ""}`,
      name: row.name || row.windowsLogin || "Unknown login",
      linked: row.userId != null,
      login: row.windowsLogin ?? "",
      activeSeconds: num(row.activeSeconds),
      lastAt: parseUtc(row.lastAt),
    })),
    days,
  };
}

/* ---------- Idle time ---------- */

export interface IdlePerson {
  key: PersonKey;
  name: string;
  linked: boolean;
  activeSeconds: number;
  /** At the PC but no keyboard or mouse. */
  idleSeconds: number;
  /** Locked, disconnected or screen off. */
  awaySeconds: number;
  /** How many pauses of at least the chosen length. */
  periods: number;
  longestSeconds: number;
  lastIdleAt: Date | null;
}
export interface IdleDay {
  day: string;
  label: string;
  activeHours: number;
  idleHours: number;
  awayHours: number;
}
export interface IdleReport {
  days: IdleDay[];
  people: IdlePerson[];
}
export interface IdlePeriod {
  id: number;
  start: Date | null;
  end: Date | null;
  seconds: number;
  kind: "idle" | "away";
  personKey: PersonKey;
  personName: string;
  device: string | null;
}
export const IDLE_PERIOD_PAGE = 50;

const idleQuery = (range: LocalRange, minSeconds: number, extra?: Record<string, string>) =>
  rangeQuery(range, { tzOffsetMinutes: String(-new Date().getTimezoneOffset()), minSeconds: String(minSeconds), ...extra });

/** Pauses shorter than minSeconds are left out of every figure. */
export async function getIdleReport(range: LocalRange, minSeconds: number): Promise<IdleReport> {
  const data = (await apiClient.get<{ data: any }>(`/agent-admin/idle?${idleQuery(range, minSeconds)}`)).data.data ?? {};
  const byDay = new Map<string, any>((data.days ?? []).map((row: any) => [String(row.day).slice(0, 10), row]));
  const days: IdleDay[] = [];
  for (let date = new Date(`${range.from}T00:00:00`); format(date, "yyyy-MM-dd") <= range.to; date = addDays(date, 1)) {
    const day = format(date, "yyyy-MM-dd");
    const row = byDay.get(day);
    days.push({ day, label: format(date, "EEE d"), activeHours: num(row?.activeSeconds) / 3600, idleHours: num(row?.idleSeconds) / 3600, awayHours: num(row?.awaySeconds) / 3600 });
  }
  return {
    days,
    people: (data.people ?? []).map((row: any) => ({
      key: row.userId != null ? `u:${row.userId}` : `l:${row.windowsLogin ?? ""}`,
      name: row.userName || row.windowsLogin || "Unknown login",
      linked: row.userId != null,
      activeSeconds: num(row.activeSeconds),
      idleSeconds: num(row.idleSeconds),
      awaySeconds: num(row.awaySeconds),
      periods: num(row.periods),
      longestSeconds: num(row.longestSeconds),
      lastIdleAt: parseUtc(row.lastIdleAt),
    })),
  };
}

export async function getIdlePeriods(range: LocalRange, minSeconds: number, person: PersonKey, page: number): Promise<IdlePeriod[]> {
  const extra: Record<string, string> = { page: String(page), pageSize: String(IDLE_PERIOD_PAGE) };
  if (person.startsWith("u:")) extra.userId = person.slice(2);
  else extra.windowsLogin = person.slice(2);
  const rows = (await apiClient.get<{ data: any[] }>(`/agent-admin/idle/periods?${idleQuery(range, minSeconds, extra)}`)).data.data ?? [];
  return rows.map((row: any) => ({
    id: num(row.idleId),
    start: parseUtc(row.startAt),
    end: parseUtc(row.endAt),
    seconds: num(row.seconds),
    kind: row.kind === "away" ? "away" : "idle",
    personKey: row.userId != null ? `u:${row.userId}` : `l:${row.windowsLogin ?? ""}`,
    personName: row.userName || row.windowsLogin || "Unknown login",
    device: row.device || null,
  }));
}
