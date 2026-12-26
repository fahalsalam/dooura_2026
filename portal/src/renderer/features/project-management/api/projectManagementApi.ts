import { parseDetails, readDetails } from "../pages/create-project/projectForm";
import { parseHistoryTime } from "@/lib/taskHistory";
import { apiService } from "@/services/api";
import {
  projectApi,
  type CreateProjectRequest,
  type ProjectDetailsByIdRow,
  type ProjectAssignedUserRow,
  type ProjectTaskTagRow,
  type ProjectLogRow,
  type ProjectTimeSummaryRow,
} from "@/services/projectService";
import type { ProjectNote } from "../pages/ProjectDetails/types";
import {
  getPatchTaskStatusHeaderId,
  mapKanbanStatusToApi,
  projectTaskApi,
  type ProjectKanbanColumn,
  type PatchTaskStatusRequest,
  type PutProjectKanbanColumnsOrderRequest,
  type CreateProjectKanbanColumnRequest,
} from "@/services/project-task-service";
import type { ProjectSummary } from "../pages/types";
import type { ProjectTask, TeamMember } from "../pages/ProjectDetails/types";
import { mapApiProject } from "../pages/utils";
import type { Assignee, TeamOption } from "../pages/create-project/types";

interface ApiUser {
  userId: number;
  userName?: string;
  email?: string;
  role?: string;
  roleName?: string;
  RoleName?: string;
}

interface ApiTeam {
  teamId: number;
  name?: string;
  isActive?: boolean;
  employees?: string;
}

export interface ProjectAssignedUserOption {
  id: number;
  name: string;
}

export interface ProjectTaskTagOption {
  tag: string;
  taskCount: number;
}

interface DetailsActor {
  id?: number;
  userId?: number;
  name?: string;
}

interface ProjectDetailsPayload {
  assigneeIds?: Array<number | DetailsActor>;
  teamIds?: Array<number | DetailsActor>;
}

function parseProjectId(projectId: string | number | undefined): number | null {
  const numericId =
    typeof projectId === "number"
      ? projectId
      : Number.parseInt(projectId ?? "", 10);
  return Number.isFinite(numericId) && numericId > 0 ? numericId : null;
}

function parseActorIdsWithNames(
  items?: Array<number | DetailsActor>
): { ids: number[]; namesById: Map<number, string> } {
  const namesById = new Map<number, string>();
  if (!Array.isArray(items)) return { ids: [], namesById };

  const ids = items
    .map((item) => {
      if (typeof item === "number") return item;
      const id = item?.id ?? item?.userId;
      if (typeof id === "number" && item?.name?.trim()) {
        namesById.set(id, item.name.trim());
      }
      return typeof id === "number" ? id : null;
    })
    .filter((id): id is number => typeof id === "number" && id > 0);

  return { ids, namesById };
}

function parseDetailsMembers(detailsJson: string): {
  assigneeIds: number[];
  assigneeNamesById: Map<number, string>;
  teamIds: number[];
} {
  if (!detailsJson?.trim()) {
    return { assigneeIds: [], assigneeNamesById: new Map(), teamIds: [] };
  }
  try {
    const parsed = JSON.parse(detailsJson) as ProjectDetailsPayload;
    const {
      ids: assigneeIds,
      namesById: assigneeNamesById,
    } = parseActorIdsWithNames(parsed.assigneeIds);
    const { ids: teamIds } = parseActorIdsWithNames(parsed.teamIds);
    return { assigneeIds, assigneeNamesById, teamIds };
  } catch {
    return { assigneeIds: [], assigneeNamesById: new Map(), teamIds: [] };
  }
}

function avatarFromSeed(name: string): string {
  const seed = name.trim() || "user";
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(seed)}`;
}

function toTeamMember(user: ApiUser): TeamMember {
  const name = user.userName || `User ${user.userId}`;
  const role = (user.roleName || user.RoleName || user.role || "").trim() || "Member";
  return {
    id: String(user.userId),
    name,
    role,
    status: "online",
    email: user.email?.trim() || undefined,
  };
}

function toTeamMemberFromDetails(userId: number, name: string): TeamMember {
  const displayName = name.trim() || `User ${userId}`;
  return {
    id: String(userId),
    name: displayName,
    role: "Member",
    status: "online",
  };
}

export async function fetchProjectSummaries(): Promise<ProjectSummary[]> {
  const response = await projectApi.getAllProjects();
  if (!response.success || !Array.isArray(response.data)) {
    return [];
  }
  return response.data.map(mapApiProject);
}

/** Projects where `userId` appears in `/getProjectAssignedUsers?projectId=…` for that project. */
export async function fetchUserAssignedProjects(userId: number): Promise<ProjectSummary[]> {
  const summaries = await fetchProjectSummaries();
  if (summaries.length === 0) return [];

  const membership = await Promise.all(
    summaries.map(async (project) => {
      const assigned = await fetchProjectAssignedUsers(project.id);
      const isAssigned = assigned.some((u) => u.id === userId);
      return isAssigned ? project : null;
    })
  );

  return membership.filter((p): p is ProjectSummary => p != null);
}

export async function toggleProjectPin(input: {
  projectId: number;
  isPinned: boolean;
}): Promise<void> {
  const response = await projectApi.putProjectPin(input);
  if (!response.success) {
    throw new Error(response.message || "Failed to update pin state");
  }
}

export async function deleteProject(projectId: number): Promise<void> {
  const response = await projectApi.deleteProject(projectId);
  if (!response.success) {
    throw new Error(response.message || "Failed to delete project");
  }
}

export async function fetchProjectDetailsById(
  projectId: string | number
): Promise<ProjectSummary | null> {
  const numericProjectId = parseProjectId(projectId);
  if (!numericProjectId) return null;

  const response = await projectApi.getProjectDetailsByProjectId(numericProjectId);
  if (!response.success || !Array.isArray(response.data) || response.data.length === 0) {
    return null;
  }
  const row = response.data[0];
  return { ...mapApiProject(row), details: readDetails(parseDetails(row.detailsJson)) };
}

export async function fetchProjectAssignedUsers(
  projectId: string | number
): Promise<ProjectAssignedUserOption[]> {
  const numericProjectId = parseProjectId(projectId);
  if (!numericProjectId) return [];
  const response = await projectApi.getProjectAssignedUsers(numericProjectId);
  if (!response.success || !Array.isArray(response.data)) {
    return [];
  }

  const unique = new Map<number, ProjectAssignedUserOption>();

  const upsertAssignedUser = (raw: Record<string, unknown>) => {
    const id = Number(raw.userId ?? raw.id);
    if (!Number.isFinite(id) || id <= 0) return;
    const fallbackName = `User ${id}`;
    const name =
      String(raw.userName ?? raw.name ?? fallbackName).trim() || fallbackName;
    if (!unique.has(id)) {
      unique.set(id, { id, name });
    }
  };

  (response.data as ProjectAssignedUserRow[]).forEach((row) => {
    // Variant A: API returns direct rows with user fields.
    upsertAssignedUser(row as unknown as Record<string, unknown>);

    // Variant B: API returns one row with `assignedUsers` JSON string.
    const assignedUsersRaw = (row as unknown as { assignedUsers?: unknown }).assignedUsers;
    if (typeof assignedUsersRaw === "string" && assignedUsersRaw.trim()) {
      try {
        const parsed = JSON.parse(assignedUsersRaw);
        if (Array.isArray(parsed)) {
          parsed.forEach((entry) => {
            if (entry && typeof entry === "object") {
              upsertAssignedUser(entry as Record<string, unknown>);
            }
          });
        }
      } catch {
        // Ignore malformed assignedUsers payload and continue.
      }
    }
  });

  return Array.from(unique.values());
}

/** One project activity-log entry, ready for the UI (date parsed, metadata decoded). */
export interface ProjectLogEntry {
  id: number;
  eventType: string;
  title: string;
  summary: string;
  occurredAt: Date;
  actorId: number | null;
  actorName: string;
  taskId: number | null;
  taskTitle: string | null;
  relatedUserName: string | null;
  fieldName: string | null;
  oldValue: string | null;
  newValue: string | null;
  commentText: string | null;
  metadata: Record<string, unknown>;
}

function parseMetadata(raw: string | null): Record<string, unknown> {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function toProjectLogEntry(row: ProjectLogRow): ProjectLogEntry {
  const occurred = parseHistoryTime({ EventType: row.eventType, OccurredAt: row.occurredAt });
  return {
    id: row.historyId,
    eventType: (row.eventType ?? "").trim() || "Activity",
    title: (row.title ?? "").trim() || (row.eventType ?? "Activity"),
    summary: (row.summary ?? "").trim(),
    occurredAt: Number.isNaN(occurred.getTime()) ? new Date(0) : occurred,
    actorId: row.actorUserId ?? null,
    actorName: (row.actorName ?? "").trim() || "System",
    taskId: row.taskId ?? null,
    taskTitle: (row.taskTitle ?? "")?.trim() || null,
    relatedUserName: (row.relatedUserName ?? "")?.trim() || null,
    fieldName: (row.fieldName ?? "")?.trim() || null,
    oldValue: row.oldValue ?? null,
    newValue: row.newValue ?? null,
    commentText: (row.commentText ?? "")?.trim() || null,
    metadata: parseMetadata(row.metadataJson),
  };
}

export async function fetchProjectLogs(
  projectId: string | number
): Promise<ProjectLogEntry[]> {
  const numericProjectId = parseProjectId(projectId);
  if (!numericProjectId) return [];
  const response = await projectApi.getProjectLogs(numericProjectId);
  if (!response.success || !Array.isArray(response.data)) {
    return [];
  }
  return response.data
    .map(toProjectLogEntry)
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
}

/** One task's time-tracking figures, ready for the UI. */
export interface ProjectTimeEntry {
  taskId: number;
  title: string;
  status: string;
  estimatedHours: number;
  loggedHours: number;
}

export async function fetchProjectTimeSummary(
  projectId: string | number
): Promise<ProjectTimeEntry[]> {
  const numericProjectId = parseProjectId(projectId);
  if (!numericProjectId) return [];
  const response = await projectApi.getProjectTimeSummary(numericProjectId);
  if (!response.success || !Array.isArray(response.data)) {
    return [];
  }
  return (response.data as ProjectTimeSummaryRow[]).map((row) => ({
    taskId: Number(row.taskId),
    title: (row.title ?? "").trim() || `Task ${row.taskId}`,
    status: (row.status ?? "").trim() || "to-do",
    estimatedHours: Number(row.estimatedHours) || 0,
    loggedHours: (Number(row.loggedSeconds) || 0) / 3600,
  }));
}

export async function fetchProjectTaskTags(
  projectId: string | number
): Promise<ProjectTaskTagOption[]> {
  const numericProjectId = parseProjectId(projectId);
  if (!numericProjectId) return [];
  const response = await projectApi.getProjectTaskTags(numericProjectId);
  if (!response.success || !Array.isArray(response.data)) {
    return [];
  }

  const tags = (response.data as ProjectTaskTagRow[])
    .map((row) => {
      const tag = String(row.tag ?? "").trim();
      if (!tag) return null;
      const parsedTaskCount = Number(row.taskCount ?? 0);
      return {
        tag,
        taskCount:
          Number.isFinite(parsedTaskCount) && parsedTaskCount >= 0
            ? parsedTaskCount
            : 0,
      };
    })
    .filter((entry): entry is ProjectTaskTagOption => entry !== null);

  const deduped = new Map<string, ProjectTaskTagOption>();
  tags.forEach((entry) => {
    const key = entry.tag.toLowerCase();
    const existing = deduped.get(key);
    if (!existing) {
      deduped.set(key, entry);
      return;
    }
    deduped.set(key, {
      tag: existing.tag.length >= entry.tag.length ? existing.tag : entry.tag,
      taskCount: existing.taskCount + entry.taskCount,
    });
  });

  return Array.from(deduped.values()).sort((a, b) =>
    a.tag.localeCompare(b.tag)
  );
}

const requireProjectId = (projectId: string | number) => {
  const id = parseProjectId(projectId);
  if (!id) throw new Error("Invalid project id");
  return id;
};

export async function fetchProjectNotes(projectId: string | number): Promise<ProjectNote[]> {
  const response = await projectApi.getProjectNotes(requireProjectId(projectId));
  return (response.data ?? []).map((row) => ({
    id: String(row.noteId),
    text: row.text ?? "",
    authorId: row.createdBy ?? 0,
    author: row.createdByName?.trim() || `User ${row.createdBy ?? ""}`.trim(),
    createdAt: new Date(row.createdAt ?? ""),
  }));
}

export async function addProjectNote(projectId: string | number, text: string): Promise<void> {
  await projectApi.addProjectNote(requireProjectId(projectId), { text: text.trim() });
}

export async function updateProjectNote(projectId: string | number, noteId: string, text: string): Promise<void> {
  await projectApi.updateProjectNote(requireProjectId(projectId), { noteId: Number(noteId), text: text.trim() });
}

export async function deleteProjectNote(projectId: string | number, noteId: string): Promise<void> {
  await projectApi.deleteProjectNote(requireProjectId(projectId), noteId);
}

export async function fetchProjectTasks(
  projectId: string | number
): Promise<ProjectTask[]> {
  const numericProjectId = parseProjectId(projectId);
  if (!numericProjectId) return [];
  return projectTaskApi.getTasksByProject(numericProjectId);
}

export async function fetchProjectKanbanColumns(
  projectId: string | number
): Promise<ProjectKanbanColumn[]> {
  const numericProjectId = parseProjectId(projectId);
  if (!numericProjectId) return [];
  return projectTaskApi.getProjectKanbanColumns(numericProjectId);
}

export async function fetchProjectCollaborators(
  projectId: string | number
): Promise<TeamMember[]> {
  const numericProjectId = parseProjectId(projectId);
  if (!numericProjectId) return [];

  const detailsRes = await projectApi.getProjectDetailsJson(numericProjectId);
  const detailsJson = detailsRes?.data?.DetailsJson || "";
  const { assigneeIds, assigneeNamesById, teamIds } = parseDetailsMembers(detailsJson);

  if (assigneeIds.length === 0 && teamIds.length === 0) {
    return [];
  }

  const [usersRes, teamsRes] = await Promise.all([
    apiService.authenticatedRequest<{ data?: unknown[] }>("/getAllusers", {
      method: "GET",
    }),
    apiService.authenticatedRequest<{ data?: unknown[] }>("/getAllTeams", {
      method: "GET",
    }),
  ]);

  const allUsers: ApiUser[] = Array.isArray(usersRes?.data)
    ? (usersRes.data as ApiUser[])
    : [];
  const allTeams: ApiTeam[] = Array.isArray(teamsRes?.data)
    ? (teamsRes.data as ApiTeam[])
    : [];

  const userIds = new Set<number>(assigneeIds);
  const direct = new Set<number>(assigneeIds);
  const teamByUser = new Map<number, string>();
  teamIds.forEach((teamId) => {
    const team = allTeams.find((entry) => Number(entry.teamId) === teamId);
    if (!team?.employees) return;
    try {
      const employees = JSON.parse(team.employees);
      if (Array.isArray(employees)) {
        employees.forEach((entry: { id?: number; userId?: number }) => {
          const id = Number(entry?.id ?? entry?.userId);
          if (!Number.isFinite(id) || id <= 0) return;
          userIds.add(id);
          if (!direct.has(id)) teamByUser.set(id, team.name?.trim() || "a team");
        });
      }
    } catch {
      // Ignore malformed team payloads.
    }
  });

  const resolved: TeamMember[] = allUsers
    .filter((user) => userIds.has(Number(user.userId)))
    .map((user) => ({ ...toTeamMember(user), team: teamByUser.get(Number(user.userId)) }));
  const resolvedIds = new Set(resolved.map((member) => Number(member.id)));
  assigneeIds.forEach((id) => {
    if (resolvedIds.has(id)) return;
    const fallbackName = assigneeNamesById.get(id) ?? `User ${id}`;
    resolved.push(toTeamMemberFromDetails(id, fallbackName));
  });

  return resolved;
}

/**
 * Changes who is on the project. Sends the details only: saving the whole project
 * from here used to empty its board lists.
 */
export async function changeProjectPeople(
  projectId: string | number,
  change: { add?: number; remove?: number }
): Promise<void> {
  const id = requireProjectId(projectId);
  const row = await fetchCreateProjectEditDetails(id);
  if (!row) throw new Error("Could not load this project.");
  const details = (row.detailsJson?.trim() ? JSON.parse(row.detailsJson) : {}) as Record<string, unknown>;
  const { ids } = parseActorIdsWithNames(details.assigneeIds as Array<number | DetailsActor> | undefined);
  const people = new Set(ids);
  if (change.add) people.add(change.add);
  if (change.remove) people.delete(change.remove);
  const response = await projectApi.updateProject(id, { details: { ...details, assigneeIds: Array.from(people) } });
  if (!response.success) throw new Error(response.message || "Failed to update project");
}

export async function fetchCreateProjectUsersTeams(): Promise<{
  users: Assignee[];
  teams: TeamOption[];
}> {
  const [usersRes, teamsRes] = await Promise.all([
    apiService.authenticatedRequest<{ success?: boolean; data?: unknown[] }>(
      "/getAllusers",
      { method: "GET" }
    ),
    apiService.authenticatedRequest<{ success?: boolean; data?: unknown[] }>(
      "/getAllTeams",
      { method: "GET" }
    ),
  ]);

  const users: Assignee[] =
    usersRes?.success && Array.isArray(usersRes.data)
      ? usersRes.data.map((raw) => {
          const row = raw as Record<string, unknown>;
          const userId = String(row.userId ?? "");
          const userName = String(
            row.userName || row.email || `User ${row.userId ?? "unknown"}`
          );
          return {
            id: userId,
            name: userName,
            avatar: row.userName
              ? avatarFromSeed(String(row.userName))
              : undefined,
          };
        })
      : [];

  const teams: TeamOption[] =
    teamsRes?.success && Array.isArray(teamsRes.data)
      ? teamsRes.data.map((raw) => {
          const row = raw as Record<string, unknown>;
          return {
            teamId: Number(row.teamId),
            name: String(row.name ?? ""),
            isActive: Boolean(row.isActive),
          };
        })
      : [];

  return { users, teams };
}

export async function fetchCreateProjectEditDetails(
  projectId: string | number
): Promise<ProjectDetailsByIdRow | null> {
  const numericProjectId = parseProjectId(projectId);
  if (!numericProjectId) return null;

  const response = await projectApi.getProjectDetailsByProjectId(numericProjectId);
  if (!response.success || !Array.isArray(response.data) || response.data.length === 0) {
    return null;
  }
  return response.data[0];
}

/**
 * Creates the project and returns its NEW business projectId, which the caller
 * needs to save anything keyed to the project (e.g. its site links). SP_ProjectMaster
 * flag 500 returns { projectAId, projectId, ... } — read projectId, NOT projectAId
 * (the surrogate); the two diverge and mixing them up caused a past 404 bug.
 * Returns null when the id cannot be read, so callers must handle that.
 */
export async function createProject(
  payload: CreateProjectRequest
): Promise<number | null> {
  const response = await projectApi.createProject(payload);
  if (!response.success) {
    throw new Error(response.message || "Failed to create project");
  }
  const row = (Array.isArray(response.data) ? response.data[0] : response.data) as
    | { projectId?: unknown }
    | null
    | undefined;
  const id = Number(row?.projectId);
  return Number.isFinite(id) && id > 0 ? id : null;
}

export async function updateProject(
  projectId: string | number,
  payload: CreateProjectRequest
): Promise<void> {
  const numericProjectId = parseProjectId(projectId);
  if (!numericProjectId) {
    throw new Error("Invalid project id");
  }
  const response = await projectApi.updateProject(numericProjectId, payload);
  if (!response.success) {
    throw new Error(response.message || "Failed to update project");
  }
}

export function mapStatusToPatchPayload(
  task: ProjectTask,
  actorUserId: number
): PatchTaskStatusRequest {
  return {
    status: mapKanbanStatusToApi(task.status),
    actorUserId,
  };
}

export function getProjectTaskPatchId(task: ProjectTask): string {
  return getPatchTaskStatusHeaderId(task);
}

export async function patchProjectTaskStatus(
  task: ProjectTask,
  actorUserId: number
): Promise<void> {
  await projectTaskApi.patchTaskStatus(
    getProjectTaskPatchId(task),
    mapStatusToPatchPayload(task, actorUserId)
  );
}

export async function createProjectKanbanColumn(
  payload: CreateProjectKanbanColumnRequest
): Promise<void> {
  await projectTaskApi.postProjectKanbanColumn(payload);
}

export async function updateProjectKanbanColumnsOrder(
  payload: PutProjectKanbanColumnsOrderRequest
): Promise<void> {
  await projectTaskApi.putProjectKanbanColumnsOrder(payload);
}

export async function deleteProjectKanbanColumn(
  projectId: number,
  columnId: string
): Promise<void> {
  await projectTaskApi.deleteProjectKanbanColumn(projectId, columnId);
}
