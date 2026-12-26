// The tasks assigned to the signed-in employee.
import { useMemo } from "react";
import { useQuery } from "react-query";
import { differenceInCalendarDays } from "date-fns";
import { isClosedStatus, normalizeTaskStatus } from "@/lib/taskStatus";
import { useProjectSummariesQuery } from "@/renderer/features/project-management/api/hooks";
import type { ProjectTask } from "@/renderer/features/project-management/pages/ProjectDetails/types";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser } from "@/store/authSlice";
import type { AdminTaskPriority } from "@/types/adminTask";
import type { CompanyTask } from "./companyTasks";
import { getPatchTaskStatusHeaderId, projectTaskApi } from "./project-task-service";

export type MyTask = Omit<CompanyTask, "assignees" | "assigneeIds" | "createdAt">;

export const MY_TASKS_KEY = "my-tasks";

export function toMyTask(task: ProjectTask, today: Date): MyTask {
  const status = normalizeTaskStatus(task.rawStatus);
  const dueDate = task.hasDueDate ? task.dueDate.end : null;
  const projectId = Number(task.projectId);
  return {
    taskId: Number(getPatchTaskStatusHeaderId(task)),
    title: task.title,
    projectId: projectId > 0 ? projectId : null,
    projectName: projectId > 0 ? task.projectName ?? null : null,
    status,
    priority: (task.priority as AdminTaskPriority | undefined) ?? null,
    dueDate,
    estimatedHours: task.estimatedHours ?? null,
    overdue: !!dueDate && !isClosedStatus(status) && differenceInCalendarDays(dueDate, today) < 0,
  };
}

/** Soonest due first; tasks without a date last. */
export const byDueDate = (a: MyTask, b: MyTask) =>
  (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity) || a.taskId - b.taskId || 0;

export const isDueToday = (task: MyTask, today = new Date()) =>
  !!task.dueDate && !isClosedStatus(task.status) && differenceInCalendarDays(task.dueDate, today) === 0;

export function useMyTasks() {
  const userId = Number(useAppSelector(selectAuthUser)?.userId ?? 0);
  const query = useQuery<ProjectTask[]>([MY_TASKS_KEY, userId], () => projectTaskApi.getAssignedTasksByUser(userId), {
    enabled: userId > 0,
    staleTime: 30 * 1000,
  });
  // The task list comes without project names.
  const projectsQuery = useProjectSummariesQuery();
  const projects = projectsQuery.data;
  const tasks = useMemo(() => {
    const today = new Date();
    const names = new Map(projects?.map((project) => [project.id, project.name]));
    return query.data
      ?.map((task) => {
        const mine = toMyTask(task, today);
        return { ...mine, projectName: names.get(String(mine.projectId)) ?? mine.projectName };
      })
      .sort(byDueDate);
  }, [query.data, projects]);
  return { ...query, tasks, refetch: () => Promise.all([query.refetch(), projectsQuery.error ? projectsQuery.refetch() : null]) };
}
