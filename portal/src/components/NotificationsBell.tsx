import { useState, type ReactNode } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  Clock3,
  FolderKanban,
  ListChecks,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { EmptyState } from "@/pages/AdminDashboard/components/DashboardShared";
import { useNotifications } from "@/hooks/useNotifications";
import { cn } from "@/lib/utils";

function formatNotificationTime(iso: string) {
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true });
  } catch {
    return iso;
  }
}

function notificationVisual(type: string): {
  icon: ReactNode;
  well: string;
  pill: string;
} {
  const key = type.trim().toLowerCase();
  if (key.includes("meet") || key.includes("calendar")) {
    return {
      icon: <CalendarDays className="h-4 w-4" />,
      well: "bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300",
      pill: "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
    };
  }
  if (key.includes("task")) {
    return {
      icon: <ListChecks className="h-4 w-4" />,
      well: "bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300",
      pill: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
    };
  }
  if (key.includes("project")) {
    return {
      icon: <FolderKanban className="h-4 w-4" />,
      well: "bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300",
      pill: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
    };
  }
  if (key.includes("alert") || key.includes("overdue") || key.includes("risk")) {
    return {
      icon: <AlertTriangle className="h-4 w-4" />,
      well: "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300",
      pill: "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
    };
  }
  return {
    icon: <Bell className="h-4 w-4" />,
    well: "bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300",
    pill: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
  };
}

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const {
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
  } = useNotifications();

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) void refresh({ silent: true });
  };

  const onMarkRead = async (notificationId: number) => {
    try {
      await markRead(notificationId);
    } catch (e) {
      toast.error("Could not mark as read", {
        description: e instanceof Error ? e.message : "Please try again.",
      });
    }
  };

  const onMarkAllRead = async () => {
    try {
      await markAllRead();
      toast.success("All notifications marked as read");
    } catch (e) {
      toast.error("Could not mark all as read", {
        description: e instanceof Error ? e.message : "Please try again.",
      });
    }
  };

  const onDelete = async (notificationId: number) => {
    try {
      await remove(notificationId);
    } catch (e) {
      toast.error("Could not delete notification", {
        description: e instanceof Error ? e.message : "Please try again.",
      });
    }
  };

  const unreadLabel =
    unreadCount === 0
      ? "You're all caught up"
      : `You have ${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`;

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative text-muted-foreground"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-rose-600 px-1 text-[10px] font-semibold tabular-nums text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
          <span
            className={cn(
              "absolute bottom-1 right-1 h-2 w-2 rounded-full border border-background",
              connected ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"
            )}
            title={connected ? "Live updates on" : "Live updates off"}
            aria-hidden
          />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="!bottom-3 !top-3 flex h-auto w-[min(100vw-1rem,420px)] flex-col gap-0 overflow-hidden rounded-lg border bg-card p-0 shadow-xl sm:w-[420px]"
      >
        <SheetHeader className="shrink-0 space-y-0 border-b px-4 py-4 text-left">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-selected text-brand-ink">
              <Bell className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <SheetTitle className="text-base font-semibold tracking-tight">
                Notifications
              </SheetTitle>
              <SheetDescription className="mt-0.5 text-sm text-muted-foreground">
                {unreadLabel}
              </SheetDescription>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold",
                  connected
                    ? "bg-muted text-success"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {connected ? "Live" : "Offline"}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground"
                aria-label="Refresh notifications"
                onClick={() => void refresh({ silent: true, showRefreshIndicator: true })}
                disabled={loading || refreshing}
              >
                <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              </Button>
              <SheetClose asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground"
                  aria-label="Close notifications"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </SheetClose>
            </div>
          </div>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col">
          {unreadCount > 0 && (
            <div className="px-4 pt-4">
              <Button
                type="button"
                variant="outline"
                className="h-10 w-full gap-1.5 rounded-xl border-indigo-200 bg-card text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
                onClick={() => void onMarkAllRead()}
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all as read
              </Button>
            </div>
          )}

          {error && (
            <div className="mx-4 mt-4 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <span className="min-w-0">{error}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 shrink-0 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-950"
                onClick={() => void refresh()}
              >
                Retry
              </Button>
            </div>
          )}

          {loading && notifications.length === 0 ? (
            <div className="flex flex-1 items-center justify-center px-4 py-8">
              <EmptyState label="Loading notifications…" loading className="h-full w-full" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-4 py-8">
              <EmptyState label="No notifications. You're all caught up." className="w-full" />
            </div>
          ) : (
            <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
              {notifications.map((n) => {
                const visual = notificationVisual(n.type);
                return (
                  <article
                    key={n.notificationId}
                    className={cn(
                      "rounded-2xl border bg-card p-3 shadow-sm",
                      n.isRead
                        ? "border-border/60"
                        : "border-indigo-200 dark:border-indigo-800"
                    )}
                  >
                    <div className="flex gap-3">
                      <div
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                          visual.well
                        )}
                      >
                        {visual.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 text-sm font-semibold leading-5 text-foreground">
                            <span className="align-middle">{n.title}</span>
                            {!n.isRead && (
                              <span
                                className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-indigo-500 align-middle"
                                aria-label="Unread"
                              />
                            )}
                          </p>
                          <div className="flex shrink-0 items-center">
                            {!n.isRead && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-xl text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/40"
                                aria-label="Mark as read"
                                onClick={() => void onMarkRead(n.notificationId)}
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-xl text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                              aria-label="Delete notification"
                              onClick={() => void onDelete(n.notificationId)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                        <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{n.message}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize",
                              visual.pill
                            )}
                          >
                            {n.type}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground">
                            <Clock3 className="h-3.5 w-3.5" />
                            {formatNotificationTime(n.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
