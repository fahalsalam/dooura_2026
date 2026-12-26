import { parseHistoryTime, describeHistory } from "@/lib/taskHistory";
import { apiClient } from "@/services/api-client";
import { API_CONFIG } from "@/services/api-config";

export interface DayHours {
  /** yyyy-MM-dd */
  day: string;
  workedHours: number;
  taskHours: number;
  completed: number;
}

export async function getMyHours(from: string, to: string): Promise<DayHours[]> {
  const response = await apiClient.get<{ data: { day: string; loggedSeconds: number; workingSeconds: number; completedTasks: number }[] }>(
    API_CONFIG.DASHBOARD.WEEKLY_PERFORMANCE(from, to)
  );
  return response.data.data.map((row) => ({
    day: row.day.slice(0, 10),
    workedHours: row.workingSeconds / 3600,
    taskHours: row.loggedSeconds / 3600,
    completed: row.completedTasks,
  }));
}

export interface ActivityItem {
  id: number;
  text: string;
  at: Date;
  taskId: number | null;
  taskTitle: string | null;
  projectName: string | null;
}

export async function getMyActivity(top: number): Promise<ActivityItem[]> {
  const response = await apiClient.get<{
    data: { historyId: number; eventType: string | null; title: string | null; summary: string | null; occurredAt: string; taskId: number | null; taskTitle: string | null; projectName: string | null }[];
  }>(API_CONFIG.DASHBOARD.ACTIVITY(top));
  return response.data.data
    .map((row) => {
      const history = { EventType: row.eventType, Title: row.title, Summary: row.summary, OccurredAt: row.occurredAt };
      return { id: row.historyId, text: describeHistory(history), at: parseHistoryTime(history), taskId: row.taskId, taskTitle: row.taskTitle, projectName: row.projectName };
    })
    .sort((a, b) => b.at.getTime() - a.at.getTime());
}
