import { useMutation, useQuery, useQueryClient } from "react-query";
import type {
  CreateProjectRequest,
} from "@/services/projectService";
import type { Assignee, TeamOption } from "../pages/create-project/types";
import type {
  ProjectNote,
  ProjectTask,
  TeamMember,
} from "../pages/ProjectDetails/types";
import type { ProjectSummary } from "../pages/types";
import {
  fetchProjectAssignedUsers,
  fetchProjectCollaborators,
  changeProjectPeople,
  fetchCreateProjectUsersTeams,
  fetchProjectDetailsById,
  fetchProjectKanbanColumns,
  fetchProjectLogs,
  fetchProjectTimeSummary,
  fetchProjectSummaries,
  fetchProjectTaskTags,
  fetchProjectTasks,
  fetchProjectNotes,
  fetchUserAssignedProjects,
  toggleProjectPin,
  createProject,
  updateProject,
  deleteProject,
  addProjectNote,
  updateProjectNote,
  deleteProjectNote,
} from "./projectManagementApi";
import type {
  ProjectAssignedUserOption,
  ProjectTaskTagOption,
  ProjectLogEntry,
  ProjectTimeEntry,
} from "./projectManagementApi";
import { projectManagementQueryKeys } from "./queryKeys";
import type { ProjectKanbanColumn } from "@/services/project-task-service";

const DEFAULT_STALE_TIME = 60 * 1000;

function parseProjectId(projectId: string | undefined): number | null {
  const numericProjectId = Number.parseInt(projectId ?? "", 10);
  return Number.isFinite(numericProjectId) && numericProjectId > 0
    ? numericProjectId
    : null;
}

export function useProjectSummariesQuery() {
  return useQuery<ProjectSummary[], Error>(
    projectManagementQueryKeys.projects(),
    fetchProjectSummaries,
    { staleTime: DEFAULT_STALE_TIME }
  );
}

export function useUserAssignedProjectsQuery(userId: number | null) {
  return useQuery<ProjectSummary[], Error>(
    userId != null
      ? projectManagementQueryKeys.userAssignedProjects(userId)
      : [...projectManagementQueryKeys.all, "user-assigned-projects", "invalid"],
    () => fetchUserAssignedProjects(userId as number),
    {
      enabled: userId != null,
      staleTime: DEFAULT_STALE_TIME,
    }
  );
}

export function useProjectPinMutation() {
  const queryClient = useQueryClient();
  return useMutation(toggleProjectPin, {
    onSuccess: () => {
      void queryClient.invalidateQueries(projectManagementQueryKeys.projects());
    },
  });
}

export function useProjectDeleteMutation() {
  const queryClient = useQueryClient();
  return useMutation((projectId: number) => deleteProject(projectId), {
    onSuccess: () => {
      void queryClient.invalidateQueries(projectManagementQueryKeys.projects());
    },
  });
}

export function useProjectDetailsQuery(projectId: string | undefined) {
  const numericProjectId = parseProjectId(projectId);
  return useQuery<ProjectSummary | null, Error>(
    numericProjectId
      ? projectManagementQueryKeys.projectDetails(numericProjectId)
      : [...projectManagementQueryKeys.all, "project-details", "invalid"],
    () => fetchProjectDetailsById(numericProjectId as number),
    {
      enabled: numericProjectId != null,
      staleTime: DEFAULT_STALE_TIME,
    }
  );
}

export function useProjectAssignedUsersQuery(projectId: string | undefined) {
  const numericProjectId = parseProjectId(projectId);
  return useQuery<ProjectAssignedUserOption[], Error>(
    numericProjectId
      ? projectManagementQueryKeys.projectAssignedUsers(numericProjectId)
      : [...projectManagementQueryKeys.all, "project-assigned-users", "invalid"],
    () => fetchProjectAssignedUsers(numericProjectId as number),
    {
      enabled: numericProjectId != null,
      staleTime: DEFAULT_STALE_TIME,
    }
  );
}

export function useProjectLogsQuery(projectId: string | undefined) {
  const numericProjectId = parseProjectId(projectId);
  return useQuery<ProjectLogEntry[], Error>(
    numericProjectId
      ? projectManagementQueryKeys.projectLogs(numericProjectId)
      : [...projectManagementQueryKeys.all, "project-logs", "invalid"],
    () => fetchProjectLogs(numericProjectId as number),
    {
      enabled: numericProjectId != null,
      staleTime: 30 * 1000,
    }
  );
}

export function useProjectTimeSummaryQuery(projectId: string | undefined) {
  const numericProjectId = parseProjectId(projectId);
  return useQuery<ProjectTimeEntry[], Error>(
    numericProjectId
      ? projectManagementQueryKeys.projectTimeSummary(numericProjectId)
      : [...projectManagementQueryKeys.all, "project-time-summary", "invalid"],
    () => fetchProjectTimeSummary(numericProjectId as number),
    {
      enabled: numericProjectId != null,
      staleTime: 30 * 1000,
    }
  );
}

export function useProjectNotesQuery(projectId: string | undefined) {
  const numericProjectId = parseProjectId(projectId);
  return useQuery<ProjectNote[], Error>(
    numericProjectId
      ? projectManagementQueryKeys.projectNotes(numericProjectId)
      : [...projectManagementQueryKeys.all, "project-notes", "invalid"],
    () => fetchProjectNotes(numericProjectId as number),
    {
      enabled: numericProjectId != null,
      staleTime: 30 * 1000,
    }
  );
}

function invalidateProjectNotes(
  queryClient: ReturnType<typeof useQueryClient>,
  projectId: number
) {
  void queryClient.invalidateQueries(
    projectManagementQueryKeys.projectNotes(projectId)
  );
}

export function useAddProjectNoteMutation(projectId: string | undefined) {
  const queryClient = useQueryClient();
  const numericProjectId = parseProjectId(projectId);
  return useMutation((text: string) => addProjectNote(projectId as string, text), {
    onSuccess: () => {
      if (numericProjectId != null) {
        invalidateProjectNotes(queryClient, numericProjectId);
      }
    },
  });
}

export function useUpdateProjectNoteMutation(projectId: string | undefined) {
  const queryClient = useQueryClient();
  const numericProjectId = parseProjectId(projectId);
  return useMutation(
    ({ noteId, text }: { noteId: string; text: string }) =>
      updateProjectNote(projectId as string, noteId, text),
    {
      onSuccess: () => {
        if (numericProjectId != null) {
          invalidateProjectNotes(queryClient, numericProjectId);
        }
      },
    }
  );
}

export function useDeleteProjectNoteMutation(projectId: string | undefined) {
  const queryClient = useQueryClient();
  const numericProjectId = parseProjectId(projectId);
  return useMutation(
    (noteId: string) => deleteProjectNote(projectId as string, noteId),
    {
      onSuccess: () => {
        if (numericProjectId != null) {
          invalidateProjectNotes(queryClient, numericProjectId);
        }
      },
    }
  );
}

export function useProjectTaskTagsQuery(projectId: string | undefined) {
  const numericProjectId = parseProjectId(projectId);
  return useQuery<ProjectTaskTagOption[], Error>(
    numericProjectId
      ? projectManagementQueryKeys.projectTaskTags(numericProjectId)
      : [...projectManagementQueryKeys.all, "project-task-tags", "invalid"],
    () => fetchProjectTaskTags(numericProjectId as number),
    {
      enabled: numericProjectId != null,
      staleTime: DEFAULT_STALE_TIME,
    }
  );
}

export function useProjectPeopleMutation(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation((change: { add?: number; remove?: number }) => changeProjectPeople(projectId, change), {
    // Refetched before the change counts as done, so the list never shows the old people.
    onSuccess: () => queryClient.invalidateQueries(projectManagementQueryKeys.all),
  });
}

export function useProjectCollaboratorsQuery(projectId: string | undefined) {
  const numericProjectId = parseProjectId(projectId);
  return useQuery<TeamMember[], Error>(
    numericProjectId
      ? projectManagementQueryKeys.projectCollaborators(numericProjectId)
      : [...projectManagementQueryKeys.all, "project-collaborators", "invalid"],
    () => fetchProjectCollaborators(numericProjectId as number),
    {
      enabled: numericProjectId != null,
      staleTime: DEFAULT_STALE_TIME,
    }
  );
}

export function useProjectTasksQuery(projectId: string | undefined) {
  const numericProjectId = parseProjectId(projectId);
  return useQuery<ProjectTask[], Error>(
    numericProjectId
      ? projectManagementQueryKeys.projectTasks(numericProjectId)
      : [...projectManagementQueryKeys.all, "project-tasks", "invalid"],
    () => fetchProjectTasks(numericProjectId as number),
    {
      enabled: numericProjectId != null,
      staleTime: DEFAULT_STALE_TIME,
    }
  );
}

export function useProjectKanbanColumnsQuery(projectId: string | undefined) {
  const numericProjectId = parseProjectId(projectId);
  return useQuery<ProjectKanbanColumn[], Error>(
    numericProjectId
      ? projectManagementQueryKeys.projectKanbanColumns(numericProjectId)
      : [...projectManagementQueryKeys.all, "project-kanban-columns", "invalid"],
    () => fetchProjectKanbanColumns(numericProjectId as number),
    {
      enabled: numericProjectId != null,
      staleTime: DEFAULT_STALE_TIME,
    }
  );
}

export function useCreateProjectUsersTeamsQuery(enabled = true) {
  return useQuery<{ users: Assignee[]; teams: TeamOption[] }, Error>(
    projectManagementQueryKeys.createProjectUsersTeams(),
    fetchCreateProjectUsersTeams,
    {
      enabled,
      staleTime: DEFAULT_STALE_TIME,
    }
  );
}

/** A project shows up in lists, on its own page and on the dashboard. */
const refreshProjects = (queryClient: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    queryClient.invalidateQueries(projectManagementQueryKeys.all),
    queryClient.invalidateQueries(["company-overview"]),
  ]);

export function useCreateProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation(createProject, { onSuccess: () => refreshProjects(queryClient) });
}

export function useUpdateProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation(
    ({ projectId, payload }: { projectId: string; payload: CreateProjectRequest }) =>
      updateProject(projectId, payload),
    { onSuccess: () => refreshProjects(queryClient) }
  );
}
