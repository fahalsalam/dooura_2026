import { useMutation, useQuery, useQueryClient } from "react-query";
import type { CreateTeamRequest } from "@/services/api";
import type { Employee } from "@/renderer/features/employee/pages/employee-management/types";
import {
  createEmployee,
  createTeam,
  deactivateTeam,
  fetchAssignedTasksByEmployee,
  fetchEmployees,
  fetchTeams,
  fetchUserReportActivityLogs,
  fetchUserReportScreenshots,
  updateEmployee,
  updateTeam,
} from "./employeeApi";
import { employeeFeatureQueryKeys } from "./queryKeys";

export function useEmployeesQuery() {
  return useQuery(employeeFeatureQueryKeys.employees(), fetchEmployees);
}

export function useTeamsQuery() {
  return useQuery(employeeFeatureQueryKeys.teams(), fetchTeams);
}

export function useCreateEmployeeMutation() {
  const queryClient = useQueryClient();
  return useMutation(createEmployee, {
    onSuccess: () => {
      void queryClient.invalidateQueries(employeeFeatureQueryKeys.employees());
    },
  });
}

export function useUpdateEmployeeMutation() {
  const queryClient = useQueryClient();
  return useMutation(updateEmployee, {
    onSuccess: () => {
      void queryClient.invalidateQueries(employeeFeatureQueryKeys.employees());
    },
  });
}

export function useCreateTeamMutation() {
  const queryClient = useQueryClient();
  return useMutation((input: CreateTeamRequest) => createTeam(input), {
    onSuccess: () => {
      void queryClient.invalidateQueries(employeeFeatureQueryKeys.teams());
    },
  });
}

export function useUpdateTeamMutation() {
  const queryClient = useQueryClient();
  return useMutation(updateTeam, {
    onSuccess: () => {
      void queryClient.invalidateQueries(employeeFeatureQueryKeys.teams());
    },
  });
}

export function useDeactivateTeamMutation() {
  const queryClient = useQueryClient();
  return useMutation(deactivateTeam, {
    onSuccess: () => {
      void queryClient.invalidateQueries(employeeFeatureQueryKeys.teams());
    },
  });
}

export function useAssignedTasksByEmployeeQuery(employeeId: number | null) {
  return useQuery(
    employeeId != null
      ? employeeFeatureQueryKeys.employeeAssignedTasks(employeeId)
      : [...employeeFeatureQueryKeys.all, "employee-assigned-tasks", "invalid"],
    () => fetchAssignedTasksByEmployee(employeeId as number),
    {
      enabled: employeeId != null,
    }
  );
}

export function useUserReportScreenshotsQuery(
  userId: number,
  pageNumber: number,
  pageSize: number,
  enabled = true
) {
  return useQuery(
    employeeFeatureQueryKeys.userReportScreenshots(userId, pageNumber, pageSize),
    () => fetchUserReportScreenshots(userId, pageNumber, pageSize),
    { enabled }
  );
}

export function useUserReportActivityLogsQuery(
  deviceName: string | undefined,
  minutesBack: number,
  enabled = true
) {
  return useQuery(
    employeeFeatureQueryKeys.userReportActivityLogs(deviceName ?? "unknown-device", minutesBack),
    () => fetchUserReportActivityLogs(deviceName as string, minutesBack),
    {
      enabled: enabled && Boolean(deviceName),
    }
  );
}

export function useUpdateEmployeeLocalMutation(
  onApply: (employee: Employee) => void
) {
  return useMutation(async (employee: Employee) => employee, {
    onSuccess: (employee) => onApply(employee),
  });
}
