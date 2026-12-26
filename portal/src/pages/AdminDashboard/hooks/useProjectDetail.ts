import { useQuery } from "react-query";
import {
  getProjectDetailSummary,
  getProjectDetailTasks,
  getProjectDetailStatusSummary,
  getProjectDetailBudgetChart,
  getTaskWorkSessions,
} from "@/services/projectManagerDetail";

const opts = { staleTime: 1000 * 60 * 2, retry: 1 } as const;

export const useProjectDetailSummary = (projectId: number | null) =>
  useQuery(
    ["pm-detail-summary", projectId],
    () => getProjectDetailSummary(projectId as number),
    { ...opts, enabled: projectId != null && projectId > 0 }
  );

export const useProjectDetailTasks = (projectId: number | null) =>
  useQuery(
    ["pm-detail-tasks", projectId],
    () => getProjectDetailTasks(projectId as number),
    { ...opts, enabled: projectId != null && projectId > 0 }
  );

export const useProjectDetailStatusSummary = (projectId: number | null) =>
  useQuery(
    ["pm-detail-status-summary", projectId],
    () => getProjectDetailStatusSummary(projectId as number),
    { ...opts, enabled: projectId != null && projectId > 0 }
  );

export const useProjectDetailBudgetChart = (projectId: number | null) =>
  useQuery(
    ["pm-detail-budget-chart", projectId],
    () => getProjectDetailBudgetChart(projectId as number),
    { ...opts, enabled: projectId != null && projectId > 0 }
  );

export const useTaskWorkSessions = (taskId: number | null, projectId: number | null) =>
  useQuery(
    ["task-work-sessions", taskId, projectId],
    () => getTaskWorkSessions(taskId as number, projectId as number),
    { ...opts, enabled: taskId != null && taskId > 0 && projectId != null && projectId > 0 }
  );
