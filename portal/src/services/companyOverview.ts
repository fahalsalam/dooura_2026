import { apiClient } from "./api-client";

/** Period of the created/completed chart. */
export type CompanyRange = "7d" | "30d" | "90d";

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function str(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function unwrap<T>(body: unknown): T {
  if (!body || typeof body !== "object") return body as T;
  const env = body as Record<string, unknown>;
  const hasSuccess = "success" in env || "Success" in env;
  const hasData = "data" in env || "Data" in env;
  if (!hasSuccess || !hasData) return body as T;
  const success = env.success ?? env.Success;
  if (success === false) {
    throw new Error(str(env.message ?? env.Message) || "Request failed");
  }
  return (env.data ?? env.Data) as T;
}

async function getData<T>(path: string, params?: Record<string, string | number>): Promise<T> {
  const { data } = await apiClient.get<unknown>(path, params ? { params } : undefined);
  return unwrap<T>(data);
}

export interface ThroughputPoint {
  label: string;
  created: number;
  completed: number;
}

export interface CompanyTaskThroughput {
  range: CompanyRange;
  caption: string;
  points: ThroughputPoint[];
}

export async function getCompanyTaskThroughput(range: CompanyRange): Promise<CompanyTaskThroughput> {
  const data = await getData<unknown>("/getCompanyTaskThroughput", { range });
  const d = rec(data);
  const resolved = str(d.range ?? d.Range);
  return {
    range: resolved === "30d" || resolved === "90d" ? resolved : range,
    caption: str(d.caption ?? d.Caption),
    points: list(d.points ?? d.Points).map((row) => {
      const p = rec(row);
      return {
        label: str(p.label ?? p.Label),
        created: num(p.created ?? p.Created),
        completed: num(p.completed ?? p.Completed),
      };
    }),
  };
}

export interface CompanyPerson {
  userId: number;
  name: string;
  initials: string;
}

export interface CompanyOverviewProject {
  projectId: number;
  name: string;
  client: string;
  progress: number;
  status: string;
  dueDate: string | null;
  owner: CompanyPerson | null;
}

function personOf(raw: unknown): CompanyPerson | null {
  if (raw == null) return null;
  const d = rec(raw);
  const name = str(d.name ?? d.Name);
  const initials = str(d.initials ?? d.Initials);
  if (!name && !initials) return null;
  return {
    userId: num(d.userId ?? d.UserId),
    name,
    initials: initials || initialsFromName(name),
  };
}

function initialsFromName(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export async function getCompanyOverviewProjects(projectLimit = 5): Promise<CompanyOverviewProject[]> {
  const data = await getData<unknown>("/getCompanyOverviewProjects", { projectLimit });
  return list(data).map((row) => {
    const p = rec(row);
    const due = p.dueDate ?? p.DueDate;
    return {
      projectId: num(p.projectId ?? p.ProjectId),
      name: str(p.name ?? p.Name),
      client: str(p.client ?? p.Client) || "Internal",
      progress: Math.min(100, Math.max(0, num(p.progress ?? p.Progress))),
      status: str(p.status ?? p.Status).toLowerCase().replace(/\s+/g, "-") || "in-progress",
      dueDate: due == null || due === "" ? null : String(due),
      owner: personOf(p.owner ?? p.Owner),
    };
  });
}
