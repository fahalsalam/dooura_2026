// Task Activity report — what the monitoring agent recorded per task. Company admins only.
import { localDayRangeToUtc, parseUtc } from "@/lib/utcDate";
import { apiClient } from "./api-client";

export interface TaskActivityRow {
  /** null = no task timer was running. */
  taskId: string | null;
  taskName: string | null;
  userId: number | null;
  userName: string | null;
  /** Set only when the login is not mapped to an employee. */
  windowsLogin: string | null;
  activeSeconds: number;
  appCount: number;
  screenshotCount: number;
  firstAt: string | null;
  lastAt: string | null;
}
export interface TaskActivityApp {
  applicationName: string;
  activeSeconds: number;
}
export interface TaskActivityBlock {
  applicationName: string;
  windowTitle: string | null;
  startAt: string;
  endAt: string;
  activeSeconds: number;
}
export interface TaskActivityScreenshot {
  screenshotId: number;
  takenAt: string | null;
  windowCaption: string | null;
  /** false while the image has not been uploaded yet. */
  hasImage: boolean;
}
export interface UtcRange {
  from: string;
  to: string;
}

export const SCREENSHOT_PAGE_SIZE = 24;

const get = async <T>(path: string, params: Record<string, string | number | null | undefined>): Promise<T> => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "") query.set(key, String(value));
  }
  const response = await apiClient.get(`/agent-admin/task-report${path}?${query.toString()}`);
  return (response.data as { data: T }).data;
};

const rowKey = (row: TaskActivityRow) => ({
  taskId: row.taskId,
  userId: row.userId,
  windowsLogin: row.windowsLogin,
});

export const taskActivityApi = {
  list: (range: UtcRange) => get<TaskActivityRow[]>("", { ...range }),
  detail: (range: UtcRange, row: TaskActivityRow) =>
    get<{ apps: TaskActivityApp[]; timeline: TaskActivityBlock[] }>("/detail", { ...range, ...rowKey(row) }),
  /** Image bytes; there is deliberately no URL that works without a login. */
  screenshotImage: (screenshotId: number) =>
    apiClient
      .get<Blob>(`/agent-admin/screenshots/${screenshotId}/image`, { responseType: "blob" })
      .then((response) => response.data),
  screenshots: (range: UtcRange, row: TaskActivityRow, page: number) =>
    get<TaskActivityScreenshot[]>("/screenshots", {
      ...range,
      ...rowKey(row),
      page,
      pageSize: SCREENSHOT_PAGE_SIZE,
    }),
};

interface TeamDayDto {
  userId: number | null;
  userName: string | null;
  windowsLogin: string | null;
  taskId: string | null;
  taskName: string | null;
  startAt: string | null;
  endAt: string | null;
  activeSeconds: number;
}

export interface TeamMemberDay {
  /** Same key the Task activity screen filters by. */
  key: string;
  name: string;
  blocks: { taskId: string | null; taskName: string | null; start: Date; end: Date }[];
  activeSeconds: number;
}

/** What each person did on one local day; people without activity are included with no blocks. */
export async function getTeamDay(day: string): Promise<TeamMemberDay[]> {
  const { from, to } = localDayRangeToUtc(day, day);
  const query = new URLSearchParams({ from, to });
  const response = await apiClient.get<{ data: TeamDayDto[] }>(`/agent-admin/team-day?${query.toString()}`);
  const people = new Map<string, TeamMemberDay>();
  for (const row of response.data.data) {
    const key = row.userId != null ? `u:${row.userId}` : `l:${row.windowsLogin ?? ""}`;
    const person = people.get(key) ?? { key, name: row.userName || row.windowsLogin || "Unknown login", blocks: [], activeSeconds: 0 };
    people.set(key, person);
    const start = parseUtc(row.startAt);
    const end = parseUtc(row.endAt);
    if (!start || !end) continue;
    person.blocks.push({ taskId: row.taskId, taskName: row.taskName, start, end });
    person.activeSeconds += row.activeSeconds;
  }
  return Array.from(people.values());
}

export const TEAM_DAY_KEY = "team-day";
