import { useCallback, useMemo, useRef } from "react";
import { useQuery, useQueryClient } from "react-query";
import { differenceInCalendarDays } from "date-fns";
import { toast } from "sonner";
import { errorText } from "@/components/page/Page";
import { boardLists } from "@/lib/board";
import { isClosedStatus, normalizeTaskStatus } from "@/lib/taskStatus";
import { useProjectKanbanColumnsQuery } from "@/renderer/features/project-management/api/hooks";
import type { ProjectTask, TeamMember } from "@/renderer/features/project-management/pages/ProjectDetails/types";
import { COMPANY_TASKS_KEY } from "@/services/companyTasks";
import { MY_TASKS_KEY } from "@/services/myTasks";
import { getPatchTaskStatusHeaderId, projectTaskApi } from "@/services/project-task-service";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";

export interface BoardTask extends Omit<ProjectTask, "dueDate"> {
  /** Business task id: used in routes and by every task endpoint. */
  key: string;
  dueDate: Date | null;
  overdue: boolean;
  people: TeamMember[];
  /** False for an employee's own list, which the API returns without names. */
  peopleKnown: boolean;
  /** The task as the API returned it; its start date is only there. */
  source: ProjectTask;
}

const NO_TASKS: ProjectTask[] = [];

function toBoardTask(source: ProjectTask, today: Date, showAll: boolean): BoardTask {
  const dueDate = source.hasDueDate ? source.dueDate.end : null;
  const people = Array.isArray(source.assignee) ? source.assignee : source.assignee ? [source.assignee] : [];
  return {
    ...source,
    key: getPatchTaskStatusHeaderId(source),
    dueDate,
    overdue: !!dueDate && !isClosedStatus(normalizeTaskStatus(source.rawStatus)) && differenceInCalendarDays(dueDate, today) < 0,
    people,
    peopleKnown: showAll || people.length > 0,
    source,
  };
}

/** Soonest due first; tasks without a date last. */
const byDueDate = (a: BoardTask, b: BoardTask) =>
  (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity) || Number(a.key) - Number(b.key) || 0;

/**
 * One project's lists and tasks. Admins get every task, everyone else the ones assigned to them,
 * unless `everyone` is set: the project page shows the whole project to people who may open it.
 */
export function useBoard(projectId: string | undefined, everyone = false) {
  const queryClient = useQueryClient();
  const showAll = useAppSelector(selectIsAdmin) || everyone;
  const userId = Number(useAppSelector(selectAuthUser)?.userId ?? 0);
  const tasksKey = useMemo(() => ["board-tasks", projectId, showAll ? "all" : userId], [projectId, showAll, userId]);

  const tasksQuery = useQuery<ProjectTask[]>(
    tasksKey,
    async () => {
      if (showAll) return projectTaskApi.getTasksByProject(projectId as string);
      const mine = await projectTaskApi.getAssignedTasksByUser(userId);
      return mine.filter((task) => String(task.projectId) === projectId);
    },
    { enabled: !!projectId && (showAll || userId > 0), staleTime: 30 * 1000 }
  );
  const listsQuery = useProjectKanbanColumnsQuery(projectId);

  const tasks = useMemo(() => {
    const today = new Date();
    return (tasksQuery.data ?? NO_TASKS).map((task) => toBoardTask(task, today, showAll)).sort(byDueDate);
  }, [tasksQuery.data, showAll]);
  const stored = useMemo(() => listsQuery.data?.map((list) => ({ id: list.columnId, title: list.title })), [listsQuery.data]);
  const lists = useMemo(() => boardLists(stored, tasks.map((task) => task.rawStatus)), [stored, tasks]);
  /** Without the lists that only appear while they have tasks. */
  const ownLists = useMemo(() => boardLists(stored, []), [stored]);

  const refresh = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries(["board-tasks"]),
        queryClient.invalidateQueries([COMPANY_TASKS_KEY]),
        queryClient.invalidateQueries([MY_TASKS_KEY]),
        queryClient.invalidateQueries(["my-activity"]),
        queryClient.invalidateQueries(["company-overview"]),
        queryClient.invalidateQueries(["project-management"]),
      ]),
    [queryClient]
  );

  const pending = useRef(0);
  /** Moves the card at once and puts it back if the change could not be saved. */
  const move = async (task: BoardTask, listId: string) => {
    const setStatus = (rawStatus: string | undefined) =>
      queryClient.setQueryData<ProjectTask[]>(tasksKey, (current) =>
        (current ?? []).map((item) => (getPatchTaskStatusHeaderId(item) === task.key ? { ...item, rawStatus } : item))
      );
    pending.current += 1;
    // A refresh already on its way would bring the old position back.
    await queryClient.cancelQueries(tasksKey);
    setStatus(listId);
    let saved = true;
    try {
      await projectTaskApi.patchTaskStatus(task.key, { status: listId, actorUserId: userId });
    } catch (error) {
      saved = false;
      setStatus(task.rawStatus);
      toast.error(`${task.title} could not be moved`, { description: errorText(error) });
    }
    pending.current -= 1;
    if (pending.current === 0) void refresh();
    return saved;
  };

  return {
    tasks,
    lists,
    ownLists,
    move,
    refresh,
    isLoading: tasksQuery.isLoading || listsQuery.isLoading,
    error: tasksQuery.error ?? listsQuery.error,
    retry: () => {
      void tasksQuery.refetch();
      void listsQuery.refetch();
    },
  };
}

export type Board = ReturnType<typeof useBoard>;
