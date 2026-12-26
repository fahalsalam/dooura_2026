import { API_CONFIG } from "@/services/api-config";
import { apiService } from "@/services/api";
import type {
  ProjectFormTemplateLayout,
  ProjectFormTemplateRecord,
} from "@/services/projectFormTemplateService";
import { getBuiltInDefaultProjectLayout } from "@/services/projectFormTemplateService";

/** Full JSON stored in `projectJson` on the API */
export interface ProjectTemplateJsonPayload {
  /** Server id when updating an existing row */
  templateId?: number;
  name: string;
  layout: ProjectFormTemplateLayout;
  updatedAt?: string;
}

export interface ProjectTemplateWriteBody {
  projectJson: string;
  isActive: boolean;
}

export interface ProjectTemplateListRow {
  id: string;
  name: string;
  updatedAt: string;
  isActive: boolean;
  /** Exact string from API — use when toggling `isActive` */
  projectJson: string;
}

function unwrapArray(res: unknown): unknown[] {
  if (!res || typeof res !== "object") return [];
  const r = res as Record<string, unknown>;
  if (Array.isArray(r.data)) return r.data;
  if (Array.isArray(r.Data)) return r.Data;
  if (Array.isArray(r)) return r;
  return [];
}

export function parseProjectTemplateJson(projectJson: string): ProjectTemplateJsonPayload | null {
  if (!projectJson || !String(projectJson).trim()) return null;
  try {
    const parsed = JSON.parse(projectJson) as ProjectTemplateJsonPayload;
    if (!parsed || typeof parsed !== "object" || !parsed.layout) return null;
    return parsed;
  } catch {
    return null;
  }
}

function mapApiRow(item: unknown): ProjectTemplateListRow | null {
  if (!item || typeof item !== "object") return null;
  const row = item as Record<string, unknown>;
  const projectJson = String(row.projectJson ?? row.ProjectJson ?? "");
  if (!projectJson.trim()) return null;
  const parsed = parseProjectTemplateJson(projectJson);
  const idRaw = row.projectTemplateId ?? row.ProjectTemplateId ?? row.templateId ?? row.TemplateId ?? row.id;
  if (idRaw == null) return null;
  const id = String(idRaw);
  const isActive = Boolean(row.isActive ?? row.IsActive ?? false);
  const updatedAtRaw = row.updatedAt ?? row.UpdatedAt ?? row.createdAt ?? row.CreatedAt;
  const updatedAt =
    typeof updatedAtRaw === "string" && updatedAtRaw.trim()
      ? updatedAtRaw
      : new Date().toISOString();
  const name = parsed?.name?.trim() || "Untitled template";
  return { id, name, updatedAt, isActive, projectJson };
}

export function listRowToRecord(row: ProjectTemplateListRow): ProjectFormTemplateRecord {
  const parsed = parseProjectTemplateJson(row.projectJson);
  const layout = parsed?.layout ?? getBuiltInDefaultProjectLayout();
  const fromRowId = Number.parseInt(row.id, 10);
  const serverTemplateId = Number.isFinite(parsed?.templateId)
    ? parsed!.templateId
    : Number.isFinite(fromRowId)
      ? fromRowId
      : undefined;
  return {
    id: row.id,
    name: parsed?.name?.trim() || row.name,
    layout,
    updatedAt: row.updatedAt,
    serverTemplateId,
    isActive: row.isActive,
    projectJson: row.projectJson,
  };
}

export const projectTemplateApi = {
  async getTemplateRecordById(templateId: string): Promise<ProjectFormTemplateRecord | null> {
    const rows = await this.getProjectTemplates();
    const row = rows.find((r) => r.id === templateId);
    return row ? listRowToRecord(row) : null;
  },

  async getProjectTemplates(): Promise<ProjectTemplateListRow[]> {
    const res = await apiService.authenticatedRequest<unknown>(API_CONFIG.PROJECTS.TEMPLATES_LIST, {
      method: "GET",
    });
    const arr = unwrapArray(res);
    const out: ProjectTemplateListRow[] = [];
    for (const item of arr) {
      const row = mapApiRow(item);
      if (row) out.push(row);
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  /** Rows returned by `GET /getActiveProjectTemplates` (typically zero or one). */
  async getActiveProjectTemplates(): Promise<ProjectTemplateListRow[]> {
    const res = await apiService.authenticatedRequest<unknown>(API_CONFIG.PROJECTS.TEMPLATES_ACTIVE_LIST, {
      method: "GET",
    });
    const arr = unwrapArray(res);
    const out: ProjectTemplateListRow[] = [];
    for (const item of arr) {
      const row = mapApiRow(item);
      if (row) out.push(row);
    }
    return out;
  },

  async postProjectTemplate(body: ProjectTemplateWriteBody): Promise<unknown> {
    return apiService.authenticatedRequest<unknown>(API_CONFIG.PROJECTS.TEMPLATES_POST, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  /** Update template and/or active flag; `projectTemplateId` is sent as a query parameter. */
  async putProjectTemplate(projectTemplateId: number, body: ProjectTemplateWriteBody): Promise<unknown> {
    const url = API_CONFIG.PROJECTS.TEMPLATES_PUT(projectTemplateId);
    return apiService.authenticatedRequest<unknown>(url, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },

  async deleteProjectTemplate(projectTemplateId: number): Promise<unknown> {
    const url = API_CONFIG.PROJECTS.TEMPLATES_DELETE(projectTemplateId);
    return apiService.authenticatedRequest<unknown>(url, {
      method: "DELETE",
    });
  },

  /** Layout merged with built-in defaults when an active template exists (`GET /getActiveProjectTemplates`). */
  async getActiveTemplateLayoutForNewProject(): Promise<ProjectFormTemplateLayout> {
    const builtIn = getBuiltInDefaultProjectLayout();
    try {
      const rows = await this.getActiveProjectTemplates();
      const active = rows[0];
      if (!active) return builtIn;
      const parsed = parseProjectTemplateJson(active.projectJson);
      if (!parsed?.layout) return builtIn;
      return {
        formDefaults: { ...builtIn.formDefaults, ...parsed.layout.formDefaults },
        modules: parsed.layout.modules ?? [],
        customFields: parsed.layout.customFields ?? [],
        customTabs: parsed.layout.customTabs ?? [],
        subtasks: parsed.layout.subtasks ?? [],
      };
    } catch {
      return builtIn;
    }
  },
};
