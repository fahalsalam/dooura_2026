import { API_CONFIG, buildApiUrl } from './api-config';
import { ApiError, apiService } from './api';

// --- API response shape ---
export interface ApiProject {
  projectAId: number;
  clientId: number;
  projectId: number;
  projectName: string;
  description: string;
  status: string;
  priority: string;
  clientName: string;
  category: string;
  dueDateStart: string;
  dueDateEnd: string;
  estimatedCost: number;
  estimatedHours: number;
  /** 0–100 from API (may be decimal e.g. 0.00) */
  progress?: number;
  Progress?: number;
  detailsJson: string | null;
  createdAt: string;
  updatedAt: string | null;
  IsPinned?: boolean;
  isPinned?: boolean;
  pinned?: boolean;
}

/** Full row from `GET /getProjectDetailsByProjectId?projectId=` (in `data[0]`). */
export type ProjectDetailsByIdRow = ApiProject & {
  kanbanColumnsJson?: string | null;
};

export interface CreateProjectColumn {
  columnId: string;
  order: number;
  title: string;
}

/**
 * @deprecated Use string[] on the request; kept for reference if an endpoint still returns objects.
 */
export interface CreateProjectActor {
  id: number;
  name: string;
}

/** One custom field (definition) plus the value the user entered, sent in `CreateProjectRequest.customFields`. */
export interface CreateProjectCustomFieldEntry {
  id: string;
  name: string;
  type: string;
  /** What the user entered (plain string; multi_select etc. may be stored as JSON/CSV). */
  value: string;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
}

// --- POST /putProject body shape (matches API contract) ---
export interface CreateProjectRequest {
  projectName: string;
  name: string;
  description: string;
  status: string;
  priority: string;
  clientName: string;
  category: string;
  dueDateStart?: string;
  dueDateEnd?: string;
  estimatedCost: number;
  estimatedHours: number;
  /** User id as string (e.g. `"4"`). */
  assigneeIds: string[];
  /** Team id as string (e.g. `"1"`). */
  teamIds: string[];
  tags: string[];
  modules: string[];
  /** Field definition + `value` for each custom field. */
  customFields: CreateProjectCustomFieldEntry[];
  /** Custom tab *labels* only; full tab+field config is in `details`. */
  customTabs: string[];
  /** Everything without a column of its own. Must be an object: the server ignores it as text. */
  details: Record<string, unknown>;
  /** Replaces the board lists; leave it out to keep them. */
  columns?: CreateProjectColumn[];
}

export interface ProjectApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T;
  errors: unknown;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

export interface PutProjectPinRequest {
  projectId: number;
  isPinned: boolean;
}

export interface ProjectDetailsJsonResponse {
  DetailsJson: string;
}

export interface ProjectAssignedUserRow {
  userId?: number;
  userName?: string;
  id?: number;
  name?: string;
}

export interface ProjectTaskTagRow {
  tag?: string;
  taskCount?: number;
}

/** One activity/audit row from `GET /getProjectLogs?projectId=` (SP_ProjectActivityLog). */
export interface ProjectLogRow {
  historyId: number;
  eventType: string;
  title: string | null;
  summary: string | null;
  occurredAt: string;
  actorUserId: number | null;
  actorName: string | null;
  taskId: number | null;
  taskTitle: string | null;
  relatedUserId: number | null;
  relatedUserName: string | null;
  fieldName: string | null;
  oldValue: string | null;
  newValue: string | null;
  commentText: string | null;
  metadataJson: string | null;
}

/** Body for `POST /addProjectNote?projectId=`. The author comes from the token. */
export interface AddProjectNoteRequest {
  text: string;
}

/** Body for `PUT /updateProjectNote?projectId=`. */
export interface UpdateProjectNoteRequest {
  noteId: number;
  text: string;
}

/** One note row from `GET /getProjectNotes?projectId=` (shape may vary; mapped in the UI layer). */
export interface ProjectNoteRow {
  noteId: number;
  text?: string | null;
  createdBy?: number;
  createdByName?: string | null;
  createdAt?: string | null;
}

/** One task's logged-vs-estimated row from `GET /getProjectTimeSummary` (SP_ProjectTimeSummary). */
export interface ProjectTimeSummaryRow {
  taskId: number;
  title: string | null;
  status: string | null;
  estimatedHours: number;
  loggedSeconds: number;
}

class ProjectApiService {
  private getToken(): string | null {
    return apiService.getToken();
  }

  private async fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = buildApiUrl(endpoint);

    const defaultHeaders: HeadersInit = { ...API_CONFIG.DEFAULT_HEADERS };
    const token = this.getToken();
    if (token) {
      defaultHeaders['Authorization'] = `Bearer ${token}`;
    }

    const config: RequestInit = {
      ...options,
      headers: { ...defaultHeaders, ...options.headers },
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new ApiError(
          data.message || `HTTP error! status: ${response.status}`,
          data.statusCode || response.status
        );
      }

      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof Error) throw new ApiError(error.message);
      throw new ApiError('An unexpected error occurred');
    }
  }

  async getAllProjects(): Promise<ProjectApiResponse<ApiProject[]>> {
    return this.fetchApi<ProjectApiResponse<ApiProject[]>>(
      API_CONFIG.PROJECTS.LIST,
      { method: 'GET' }
    );
  }

  async createProject(data: CreateProjectRequest): Promise<ProjectApiResponse<ApiProject>> {
    return this.fetchApi<ProjectApiResponse<ApiProject>>(
      API_CONFIG.PROJECTS.CREATE,
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  }

  /** Only the fields that are sent change. */
  async updateProject(
    projectId: string | number,
    data: Partial<CreateProjectRequest>
  ): Promise<ProjectApiResponse<ApiProject>> {
    return this.fetchApi<ProjectApiResponse<ApiProject>>(
      API_CONFIG.PROJECTS.UPDATE,
      {
        method: "PUT",
        headers: {
          projectId: String(projectId),
        },
        body: JSON.stringify(data),
      }
    );
  }

  async deleteProject(projectId: string | number): Promise<ProjectApiResponse<unknown>> {
    return this.fetchApi<ProjectApiResponse<unknown>>(
      API_CONFIG.PROJECTS.DELETE(projectId),
      { method: 'DELETE' }
    );
  }

  async putProjectPin(data: PutProjectPinRequest): Promise<ProjectApiResponse<unknown>> {
    return this.fetchApi<ProjectApiResponse<unknown>>(
      API_CONFIG.PROJECTS.PIN,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      }
    );
  }

  async getProjectDetailsJson(projectId: string | number): Promise<ProjectApiResponse<ProjectDetailsJsonResponse>> {
    return this.fetchApi<ProjectApiResponse<ProjectDetailsJsonResponse>>(
      API_CONFIG.PROJECTS.DETAILS_JSON(projectId),
      { method: 'GET' }
    );
  }

  async getProjectDetailsByProjectId(
    projectId: string | number
  ): Promise<ProjectApiResponse<ProjectDetailsByIdRow[]>> {
    return this.fetchApi<ProjectApiResponse<ProjectDetailsByIdRow[]>>(
      API_CONFIG.PROJECTS.BY_PROJECT_ID(projectId),
      { method: "GET" }
    );
  }

  async getProjectAssignedUsers(
    projectId: string | number
  ): Promise<ProjectApiResponse<ProjectAssignedUserRow[]>> {
    return this.fetchApi<ProjectApiResponse<ProjectAssignedUserRow[]>>(
      API_CONFIG.PROJECTS.ASSIGNED_USERS(projectId),
      { method: "GET" }
    );
  }

  async getProjectLogs(
    projectId: string | number
  ): Promise<ProjectApiResponse<ProjectLogRow[]>> {
    return this.fetchApi<ProjectApiResponse<ProjectLogRow[]>>(
      API_CONFIG.PROJECTS.LOGS(projectId),
      { method: "GET" }
    );
  }

  async getProjectTimeSummary(
    projectId: string | number
  ): Promise<ProjectApiResponse<ProjectTimeSummaryRow[]>> {
    return this.fetchApi<ProjectApiResponse<ProjectTimeSummaryRow[]>>(
      API_CONFIG.PROJECTS.TIME_SUMMARY(projectId),
      { method: "GET" }
    );
  }

  async getProjectTaskTags(
    projectId: string | number
  ): Promise<ProjectApiResponse<ProjectTaskTagRow[]>> {
    return this.fetchApi<ProjectApiResponse<ProjectTaskTagRow[]>>(
      API_CONFIG.PROJECTS.TASK_TAGS(projectId),
      { method: "GET" }
    );
  }

  async getProjectNotes(
    projectId: string | number
  ): Promise<ProjectApiResponse<ProjectNoteRow[]>> {
    return this.fetchApi<ProjectApiResponse<ProjectNoteRow[]>>(
      API_CONFIG.PROJECTS.NOTES(projectId),
      { method: "GET" }
    );
  }

  async addProjectNote(
    projectId: string | number,
    data: AddProjectNoteRequest
  ): Promise<ProjectApiResponse<unknown>> {
    return this.fetchApi<ProjectApiResponse<unknown>>(
      API_CONFIG.PROJECTS.ADD_NOTE(projectId),
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  }

  async updateProjectNote(
    projectId: string | number,
    data: UpdateProjectNoteRequest
  ): Promise<ProjectApiResponse<unknown>> {
    return this.fetchApi<ProjectApiResponse<unknown>>(
      API_CONFIG.PROJECTS.UPDATE_NOTE(projectId),
      {
        method: "PUT",
        body: JSON.stringify(data),
      }
    );
  }

  async deleteProjectNote(
    projectId: string | number,
    noteId: string
  ): Promise<ProjectApiResponse<unknown>> {
    return this.fetchApi<ProjectApiResponse<unknown>>(
      API_CONFIG.PROJECTS.DELETE_NOTE(projectId, noteId),
      { method: "DELETE" }
    );
  }
}

export const projectApi = new ProjectApiService();
