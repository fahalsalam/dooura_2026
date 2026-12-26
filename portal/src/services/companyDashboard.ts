// Company dashboard read models over the monitoring agent's activity. Company admins only.
import { addDays, format, startOfDay } from "date-fns";
import { apiClient } from "./api-client";

export interface DailyActivity {
  /** Local day, "yyyy-MM-dd". */
  day: string;
  label: string;
  /** Active time while a task timer was running. */
  taskSeconds: number;
  /** Active time with no task timer running. */
  noTaskSeconds: number;
  people: number;
}

export interface TopApp {
  name: string;
  activeSeconds: number;
  people: number;
  /** The program's own icon as a data URL; null until an agent has uploaded it. */
  icon: string | null;
}

/** The last `days` local days including today, as UTC instants. */
function lastDays(days: number) {
  const start = addDays(startOfDay(new Date()), -(days - 1));
  return { start, from: start.toISOString(), to: addDays(start, days).toISOString() };
}

async function get<T>(path: string, params: Record<string, string | number>): Promise<T> {
  const response = await apiClient.get<{ data: T }>(`/agent-admin/${path}`, { params });
  return response.data.data;
}

/** One entry per day, oldest first; days without activity are included as zero. */
export async function getDailyActivity(days: number): Promise<DailyActivity[]> {
  const { start, from, to } = lastDays(days);
  const rows = await get<{ day: string; taskSeconds: number; noTaskSeconds: number; people: number }[]>("daily-activity", {
    from,
    to,
    tzOffsetMinutes: -new Date().getTimezoneOffset(),
  });
  const byDay = new Map(rows.map((row) => [String(row.day).slice(0, 10), row]));
  return Array.from({ length: days }, (_, index) => {
    const date = addDays(start, index);
    const day = format(date, "yyyy-MM-dd");
    const row = byDay.get(day);
    return {
      day,
      label: format(date, "EEE d"),
      taskSeconds: Number(row?.taskSeconds) || 0,
      noTaskSeconds: Number(row?.noTaskSeconds) || 0,
      people: Number(row?.people) || 0,
    };
  });
}

export async function getTopApps(days: number, top = 6): Promise<TopApp[]> {
  const { from, to } = lastDays(days);
  const rows = await get<{ applicationName: string; activeSeconds: number; people: number; iconBase64?: string | null }[]>("top-apps", { from, to, top });
  return rows.map((row) => ({
    name: row.applicationName,
    activeSeconds: Number(row.activeSeconds) || 0,
    people: Number(row.people) || 0,
    // Only plain base64 goes into the URL, so nothing else can ride along.
    icon: row.iconBase64 && /^[A-Za-z0-9+/]+=*$/.test(row.iconBase64) ? `data:image/png;base64,${row.iconBase64}` : null,
  }));
}
