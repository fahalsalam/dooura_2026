// Agent admin API — monitoring-agent identity links (logins ↔ employees) + devices.
import { apiClient } from "./api-client";
import { API_CONFIG } from "./api-config";

export interface AgentMapping {
  mapId: number;
  windowsLogin: string;
  userId: number | null;
  userName: string | null;
  email: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface AgentDevice {
  deviceId: number;
  machineId: string;
  hostname: string | null;
  firstSeen: string;
  lastSeen: string;
}

export interface AgentInstaller {
  available: boolean;
  /** Why there is nothing to download, when available is false. */
  reason: string | null;
  version: string | null;
  sizeBytes: number;
  fileName: string | null;
  /** Relative to the API base; works for ten minutes. */
  downloadPath: string | null;
}

/** The address a browser can download from directly: the link itself carries the permission. */
export const agentDownloadUrl = (downloadPath: string) => `${API_CONFIG.BASE_URL.replace(/\/+$/, "")}/${downloadPath}`;

// The portal wraps payloads as { success, message, data }. Unwrap to the inner data.
const unwrap = <T>(r: { data: unknown }): T => {
  const body = r.data as { data?: T } | T;
  return (body as { data?: T })?.data ?? (body as T);
};

export const agentAdminApi = {
  getMappings: (onlyUnmapped = false) =>
    apiClient
      .get(`/agent-admin/mappings?onlyUnmapped=${onlyUnmapped}`)
      .then((r) => unwrap<AgentMapping[]>(r) ?? []),

  getDevices: () =>
    apiClient.get(`/agent-admin/devices`).then((r) => unwrap<AgentDevice[]>(r) ?? []),

  getInstaller: () => apiClient.get(`/agent-admin/installer`).then((r) => unwrap<AgentInstaller>(r)),

  mapUser: (windowsLogin: string, userId: number | null) =>
    apiClient.post(`/agent-admin/map`, { windowsLogin, userId }).then((r) => r.data),
};
