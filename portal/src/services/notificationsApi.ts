import { apiClient } from "./api-client";
import { API_CONFIG } from "./api-config";

export interface NotificationDto {
  notificationId: number;
  clientId: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationsListResponse {
  success: boolean;
  message: string;
  data: NotificationDto[];
  errors: unknown;
  timestamp?: string;
  statusCode: number;
  traceId?: string;
}

export interface NotificationMutationResponse {
  success: boolean;
  message: string;
  data?: unknown;
  errors: unknown;
  timestamp?: string;
  statusCode: number;
  traceId?: string;
}

/** Same host as REST API, path `/hubs/notifications` (JWT via accessTokenFactory). */
export function getNotificationsHubUrl(): string {
  const base = API_CONFIG.BASE_URL.replace(/\/$/, "");
  try {
    const u = new URL(base);
    return `${u.origin}/hubs/notifications`;
  } catch {
    const origin = base.split("/api/v1")[0] || base;
    return `${origin.replace(/\/$/, "")}/hubs/notifications`;
  }
}

export async function getNotifications(isRead?: boolean): Promise<NotificationDto[]> {
  const params =
    isRead === undefined ? undefined : { isRead: isRead ? "true" : "false" };
  const { data } = await apiClient.get<NotificationsListResponse>("/getNotifications", {
    params,
  });
  if (!data.success || !Array.isArray(data.data)) {
    throw new Error(
      typeof data.message === "string" ? data.message : "Failed to load notifications"
    );
  }
  return data.data;
}

export async function markNotificationRead(notificationId: number): Promise<void> {
  const { data } = await apiClient.put<NotificationMutationResponse>(
    "/putNotificationRead",
    {},
    { params: { notificationId } }
  );
  if (!data.success) {
    throw new Error(
      typeof data.message === "string" ? data.message : "Failed to mark notification read"
    );
  }
}

export async function markAllNotificationsRead(): Promise<void> {
  const { data } = await apiClient.put<NotificationMutationResponse>(
    "/putAllNotificationsRead"
  );
  if (!data.success) {
    throw new Error(
      typeof data.message === "string" ? data.message : "Failed to mark all as read"
    );
  }
}

export async function deleteNotification(notificationId: number): Promise<void> {
  const { data } = await apiClient.delete<NotificationMutationResponse>(
    "/deleteNotification",
    { params: { notificationId } }
  );
  if (!data.success) {
    throw new Error(
      typeof data.message === "string" ? data.message : "Failed to delete notification"
    );
  }
}
