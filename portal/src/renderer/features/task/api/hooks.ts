import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import type { Task } from "@/types/task";
import type { AdminTask, AdminTaskFilters } from "@/types/adminTask";
import {
  fetchAssignedTasksByUser,
  fetchFilteredAdminTasks,
  patchAssignedTaskStatusById,
  updateAdminTaskStatus,
} from "./taskApi";
import { taskFeatureQueryKeys } from "./queryKeys";

function serializeFilters(filters: AdminTaskFilters): string {
  return JSON.stringify({
    status: filters.status,
    priority: filters.priority,
    assigneeId: filters.assigneeId,
    search: filters.search,
  });
}

export function useAssignedTasksQuery(userId: number | null) {
  return useQuery<Task[], Error>(
    userId
      ? taskFeatureQueryKeys.assignedTasks(userId)
      : [...taskFeatureQueryKeys.all, "assigned-tasks", "invalid"],
    () => fetchAssignedTasksByUser(userId as number),
    {
      enabled: userId != null,
      staleTime: 60 * 1000,
    }
  );
}

export function usePatchAssignedTaskStatusMutation(userId: number | null) {
  const queryClient = useQueryClient();
  return useMutation(patchAssignedTaskStatusById, {
    onSuccess: () => {
      if (userId != null) {
        void queryClient.invalidateQueries(taskFeatureQueryKeys.assignedTasks(userId));
      }
    },
  });
}

export function useAdminTasksQuery(filters: AdminTaskFilters) {
  const key = useMemo(() => serializeFilters(filters), [filters]);
  return useQuery<AdminTask[], Error>(
    taskFeatureQueryKeys.adminTasks(key),
    () => fetchFilteredAdminTasks(filters),
    {
      staleTime: 30 * 1000,
    }
  );
}

export function useUpdateAdminTaskStatusMutation(filters: AdminTaskFilters) {
  const queryClient = useQueryClient();
  const key = useMemo(() => serializeFilters(filters), [filters]);
  return useMutation(updateAdminTaskStatus, {
    onSuccess: () => {
      void queryClient.invalidateQueries(taskFeatureQueryKeys.adminTasks(key));
    },
  });
}
