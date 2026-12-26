import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as signalR from "@microsoft/signalr";
import { apiService } from "@/services/api";
import {
  deleteNotification as deleteNotificationApi,
  getNotifications,
  getNotificationsHubUrl,
  markAllNotificationsRead as markAllNotificationsReadApi,
  markNotificationRead as markNotificationReadApi,
  type NotificationDto,
} from "@/services/notificationsApi";

const HUB_EVENT = "notificationsUpdated";
const HUB_METHOD_JOIN = "JoinMyNotifications";
/** Coalesce rapid hub events into one scheduled GET. */
const HUB_REFRESH_DEBOUNCE_MS = 400;
/**
 * Max how often REST `getNotifications` may run because of SignalR alone.
 * Stops feedback loops if the server emits `notificationsUpdated` on every poll or after each read.
 */
const HUB_MIN_REST_FETCH_INTERVAL_MS = 8000;

function isNotificationsSignalREnabled(): boolean {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  const v = env?.VITE_USE_NOTIFICATIONS_SIGNALR;
  if (v == null || v === "") return true;
  return v.toLowerCase() !== "false" && v !== "0";
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const mountedRef = useRef(true);
  const refreshRef = useRef<
    (opts?: { silent?: boolean; showRefreshIndicator?: boolean }) => Promise<void>
  >(() => Promise.resolve());

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const refresh = useCallback(
    async (opts?: { silent?: boolean; showRefreshIndicator?: boolean }) => {
      const token = apiService.getToken();
      if (!token) {
        if (!opts?.silent) {
          setLoading(false);
          setNotifications([]);
          setError(null);
        }
        return;
      }

      try {
        if (!opts?.silent) setLoading(true);
        if (opts?.showRefreshIndicator) setRefreshing(true);
        if (!opts?.silent) setError(null);
        const list = await getNotifications();
        if (!mountedRef.current) return;
        setNotifications(list);
        setError(null);
      } catch (e) {
        if (!mountedRef.current) return;
        if (!opts?.silent) {
          const msg = e instanceof Error ? e.message : "Failed to load notifications";
          setError(msg);
        }
      } finally {
        if (!opts?.silent && mountedRef.current) setLoading(false);
        if (opts?.showRefreshIndicator && mountedRef.current) setRefreshing(false);
      }
    },
    []
  );

  refreshRef.current = refresh;

  const markRead = useCallback(async (notificationId: number) => {
    await markNotificationReadApi(notificationId);
    setNotifications((prev) =>
      prev.map((n) =>
        n.notificationId === notificationId
          ? { ...n, isRead: true, readAt: new Date().toISOString() }
          : n
      )
    );
  }, []);

  const markAllRead = useCallback(async () => {
    await markAllNotificationsReadApi();
    setNotifications((prev) =>
      prev.map((n) => ({
        ...n,
        isRead: true,
        readAt: n.readAt ?? new Date().toISOString(),
      }))
    );
  }, []);

  const remove = useCallback(async (notificationId: number) => {
    await deleteNotificationApi(notificationId);
    setNotifications((prev) => prev.filter((n) => n.notificationId !== notificationId));
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refreshRef.current({ silent: false });

    const token = apiService.getToken();
    if (!token) {
      setConnected(false);
      return () => {
        mountedRef.current = false;
      };
    }

    if (!isNotificationsSignalREnabled()) {
      setConnected(false);
      return () => {
        mountedRef.current = false;
      };
    }

    let lastHubRestFetchAt = 0;
    const hubUrl = getNotificationsHubUrl();
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: () => apiService.getToken() ?? "",
        transport:
          signalR.HttpTransportType.WebSockets | signalR.HttpTransportType.LongPolling,
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    let hubDebounce: ReturnType<typeof setTimeout> | null = null;
    const scheduleHubRefresh = () => {
      if (hubDebounce) clearTimeout(hubDebounce);
      hubDebounce = setTimeout(() => {
        hubDebounce = null;
        if (!mountedRef.current) return;
        const now = Date.now();
        if (now - lastHubRestFetchAt < HUB_MIN_REST_FETCH_INTERVAL_MS) {
          return;
        }
        lastHubRestFetchAt = now;
        void refreshRef.current({ silent: true });
      }, HUB_REFRESH_DEBOUNCE_MS);
    };

    connection.on(HUB_EVENT, scheduleHubRefresh);

    connection.onreconnecting(() => {
      if (mountedRef.current) setConnected(false);
    });

    connection.onreconnected(() => {
      if (mountedRef.current) {
        setConnected(true);
        scheduleHubRefresh();
      }
    });

    connection.onclose(() => {
      if (mountedRef.current) setConnected(false);
    });

    let cancelled = false;
    void (async () => {
      try {
        await connection.start();
        if (cancelled || !mountedRef.current) return;
        setConnected(true);
        await connection.invoke(HUB_METHOD_JOIN);
      } catch {
        if (mountedRef.current) {
          setConnected(false);
          setError((prev) => prev ?? "Real-time notifications unavailable");
        }
      }
    })();

    return () => {
      cancelled = true;
      if (hubDebounce) clearTimeout(hubDebounce);
      mountedRef.current = false;
      void connection.stop();
    };
    // Hub + initial fetch must run once; refresh is always read via refreshRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    notifications,
    loading,
    refreshing,
    error,
    unreadCount,
    connected,
    refresh,
    markRead,
    markAllRead,
    remove,
  };
}
