"use client";

import React, { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Download, RefreshCw, Activity, ChevronDown, ChevronUp } from "lucide-react";
import {
  type ScreenshotRecord,
  type SystemIdleLogs,
  type TopApplication,
} from "@/renderer/features/employee/api/employeeApi";
import {
  useUserReportActivityLogsQuery,
  useUserReportScreenshotsQuery,
} from "@/renderer/features/employee/api/hooks";

export interface UserReportPageProps {
  userId: number;
  userName: string;
  deviceName?: string;
  onBack: () => void;
}

const PAGE_SIZE = 12;

const formatDateTime = (value: string) => {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: true,
  });
};

const formatFileSize = (bytes: number) => {
  if (!bytes) return "0 KB";
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const size = bytes / Math.pow(1024, i);
  return `${size.toFixed(1)} ${sizes[i]}`;
};

export default function UserReportPage({
  userId,
  userName,
  deviceName,
  onBack,
}: UserReportPageProps) {


  const [viewType, setViewType] = useState<"screenshots" | "activity-logs">("screenshots");
  const [screenshots, setScreenshots] = useState<ScreenshotRecord[]>([]);
  const [topApplications, setTopApplications] = useState<TopApplication[]>([]);
  const [systemIdleLogs, setSystemIdleLogs] = useState<SystemIdleLogs | null>(null);
  const [isLoadingFirstPage, setIsLoadingFirstPage] = useState(true);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [minutesBack, setMinutesBack] = useState(15);
  const [expandedAppIdx, setExpandedAppIdx] = useState<number | null>(null);
  const loaderRef = useRef<HTMLDivElement | null>(null);
  const screenshotsQuery = useUserReportScreenshotsQuery(
    userId,
    pageNumber,
    PAGE_SIZE,
    viewType === "screenshots"
  );
  const activityLogsQuery = useUserReportActivityLogsQuery(
    deviceName,
    minutesBack,
    viewType === "activity-logs"
  );

  useEffect(() => {
    if (viewType !== "screenshots") return;
    const isFirstPage = pageNumber === 1;
    if (isFirstPage) {
      setIsLoadingFirstPage(screenshotsQuery.isLoading);
    }
    setIsFetching(screenshotsQuery.isFetching);

    if (screenshotsQuery.error) {
      const message =
        screenshotsQuery.error instanceof Error
          ? screenshotsQuery.error.message
          : "Unable to load screenshots. Please try again.";
      setError(message);
      setHasMore(false);
      return;
    }

    if (!screenshotsQuery.data) return;

    setError(null);
    const response = screenshotsQuery.data;
    const nextScreenshots = response.screenshots || [];
    setScreenshots((prev) =>
      isFirstPage ? nextScreenshots : [...prev, ...nextScreenshots]
    );
    const fetchedTotalCount = response.totalCount ?? totalCount;
    const fetchedTotalPages = response.totalPages ?? totalPages;
    setTotalCount(fetchedTotalCount);
    setTotalPages(fetchedTotalPages);

    const fetchedPageNumber = response.pageNumber ?? pageNumber;
    const moreAvailable =
      nextScreenshots.length > 0 && fetchedPageNumber < fetchedTotalPages;
    setHasMore(moreAvailable);
  }, [
    pageNumber,
    screenshotsQuery.data,
    screenshotsQuery.error,
    screenshotsQuery.isFetching,
    screenshotsQuery.isLoading,
    totalCount,
    totalPages,
    viewType,
  ]);

  useEffect(() => {
    if (viewType !== "activity-logs") return;
    if (!deviceName) {
      setError("Device information not available for this user.");
      return;
    }

    setIsLoadingLogs(activityLogsQuery.isLoading);
    if (activityLogsQuery.error) {
      const message =
        activityLogsQuery.error instanceof Error
          ? activityLogsQuery.error.message
          : "Unable to load activity logs. Please try again.";
      setError(message);
      return;
    }
    if (!activityLogsQuery.data) return;

    setError(null);
    setTopApplications(activityLogsQuery.data.data.topApplications || []);
    setSystemIdleLogs(activityLogsQuery.data.data.systemIdleLogs || null);
  }, [activityLogsQuery.data, activityLogsQuery.error, activityLogsQuery.isLoading, deviceName, viewType]);

  useEffect(() => {
    setPageNumber(1);
    setScreenshots([]);
    setTopApplications([]);
    setSystemIdleLogs(null);
    setHasMore(true);
    setTotalCount(0);
    setTotalPages(0);
    setError(null);
    setIsLoadingFirstPage(true);
  }, [userId, viewType]);

  useEffect(() => {
    if (!hasMore || isFetching || screenshots.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setPageNumber((prev) => prev + 1);
        }
      },
      {
        rootMargin: "200px",
        threshold: 0.1,
      }
    );

    const currentRef = loaderRef.current;
    if (currentRef) {
      observer.observe(currentRef);
    }

    return () => {
      if (currentRef) {
        observer.unobserve(currentRef);
      }
    };
  }, [hasMore, isFetching, screenshots.length]);



  const handleOpenScreenshot = (url: string) => {
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleManualRefresh = () => {
    if (viewType === "screenshots") {
      setPageNumber(1);
      setScreenshots([]);
      setHasMore(true);
      void screenshotsQuery.refetch();
    } else {
      setTopApplications([]);
      setSystemIdleLogs(null);
      void activityLogsQuery.refetch();
    }
    setError(null);
  };

  return (
    <div className="space-y-6 px-6 pb-">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <Button variant="outline" onClick={onBack} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back to Employees
        </Button>
        <div className="flex items-center gap-3">
          <Select value={viewType} onValueChange={(value) => setViewType(value as "screenshots" | "activity-logs")}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select view" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="screenshots">Screenshots</SelectItem>
              <SelectItem value="activity-logs">Activity Logs</SelectItem>
            </SelectContent>
          </Select>

          {viewType === "activity-logs" && (
            <Select value={minutesBack.toString()} onValueChange={(v) => setMinutesBack(parseInt(v))}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="Time Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="15">Last 15m</SelectItem>
                <SelectItem value="30">Last 30m</SelectItem>
                <SelectItem value="60">Last 1h</SelectItem>
                <SelectItem value="120">Last 2h</SelectItem>
                <SelectItem value="240">Last 4h</SelectItem>
                <SelectItem value="480">Last 8h</SelectItem>
                <SelectItem value="1440">Last 24h</SelectItem>
              </SelectContent>
            </Select>
          )}
          <div className="text-right">
            <p className="text-sm text-muted-foreground">User</p>
            <p className="font-semibold text-foreground">{userName}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleManualRefresh}
            disabled={(isFetching && pageNumber === 1) || isLoadingLogs}
            aria-label="Refresh view"
            title="Refresh view"
          >
            <RefreshCw
              className={`h-4 w-4 ${(isFetching && pageNumber === 1) || isLoadingLogs ? "animate-spin" : ""
                }`}
            />
          </Button>
        </div>
      </div>

      {viewType === "screenshots" ? (
        <>
          {error && (
            <Card className="border-destructive/30 bg-destructive/5">
              <CardContent className="py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-destructive">
                    Failed to load screenshots
                  </p>
                  <p className="text-sm text-muted-foreground">{error}</p>
                </div>
                <Button variant="destructive" onClick={() => void screenshotsQuery.refetch()}>
                  Retry
                </Button>
              </CardContent>
            </Card>
          )}

          {isLoadingFirstPage ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: PAGE_SIZE }).map((_, index) => (
                <Card key={index} className="overflow-hidden">
                  <Skeleton className="h-40 w-full" />
                  <CardContent className="p-4 space-y-3">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-8 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : screenshots.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-10 text-center space-y-2">
                <p className="text-lg font-semibold text-foreground">
                  No screenshots found
                </p>
                <p className="text-muted-foreground text-sm">
                  This user has no captured activity for the selected page.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {screenshots.map((shot) => (
                <Card key={shot.screenshotId} className="overflow-hidden">
                  <div className="relative h-52 bg-muted">
                    <img
                      src={shot.blobUrl}
                      alt={shot.fileName}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute top-2 left-2">
                      <Badge variant="secondary" className="bg-black/60 text-white">
                        Session #{shot.sessionId}
                      </Badge>
                    </div>
                  </div>
                  <CardContent className="p-4 space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground truncate">
                        {shot.fileName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(shot.fileSize)}
                      </p>
                    </div>
                    <div className="text-xs space-y-1 text-muted-foreground">
                      <p>
                        Captured:{" "}
                        <span className="text-foreground">
                          {formatDateTime(shot.captureTime)}
                        </span>
                      </p>
                      <p>
                        Uploaded:{" "}
                        <span className="text-foreground">
                          {formatDateTime(shot.uploadTime)}
                        </span>
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full gap-2"
                      onClick={() => handleOpenScreenshot(shot.blobUrl)}
                    >
                      <Download className="h-4 w-4" />
                      View Full Resolution
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <div ref={loaderRef} className="py-6">
            {isFetching && !isLoadingFirstPage && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Card key={index} className="overflow-hidden">
                    <Skeleton className="h-40 w-full" />
                    <CardContent className="p-4 space-y-3">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-3 w-28" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
            {!hasMore && screenshots.length > 0 && (
              <p className="text-sm text-muted-foreground text-center">
                You've reached the end of the activity log.
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          {error && viewType === "activity-logs" && (
            <Card className="border-destructive/30 bg-destructive/5">
              <CardContent className="py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-destructive">
                    Failed to load activity logs
                  </p>
                  <p className="text-sm text-muted-foreground">{error}</p>
                </div>
                <Button variant="destructive" onClick={() => void activityLogsQuery.refetch()}>
                  Retry
                </Button>
              </CardContent>
            </Card>
          )}

          {isLoadingLogs ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-48" />
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-xl" />
                ))}
              </div>
            </div>
          ) : !topApplications.length && !systemIdleLogs?.idlePeriods.length ? (
            <Card className="border-dashed">
              <CardContent className="py-16 text-center space-y-4">
                <div className="flex justify-center">
                  <div className="rounded-full bg-primary/10 p-4">
                    <Activity className="h-8 w-8 text-primary" />
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-lg font-semibold text-foreground">
                    No activity logs found
                  </p>
                  <p className="text-muted-foreground text-sm max-w-md mx-auto">
                    {deviceName
                      ? "There are no activity logs or idle periods available for this device in the last 60 minutes."
                      : "Device information is required to fetch activity logs."}
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-8">
              {/* Top Applications Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-primary" />
                  <h3 className="text-lg font-semibold">Top Applications</h3>
                </div>
                <div className="bg-card rounded-xl border-none shadow-sm overflow-hidden overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[700px]">
                    <thead>
                      <tr className="bg-muted/50 border-b border-border/50">
                        <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Application</th>
                        <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Category</th>
                        <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Usage Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {topApplications.map((app, idx) => {
                        const isExpanded = expandedAppIdx === idx;
                        return (
                          <React.Fragment key={idx}>
                            <tr
                              className="hover:bg-muted/30 transition-colors group cursor-pointer"
                              onClick={() => setExpandedAppIdx(isExpanded ? null : idx)}
                            >
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="flex items-center gap-3">
                                  {isExpanded ? (
                                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                  )}
                                  <div className="flex flex-col">
                                    <span className="text-sm font-semibold">{app.applicationName}</span>
                                    <span className="text-[10px] text-muted-foreground">
                                      {app.projects.length} Projects
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <Badge variant="outline" className="text-[10px]">
                                  {app.fileCategory}
                                </Badge>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium">{(app.totalMinutesUsed || 0).toFixed(1)}m</span>
                                  <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden hidden sm:block">
                                    <div
                                      className="h-full bg-primary"
                                      style={{ width: `${Math.min(((app.totalMinutesUsed || 0) / 60) * 100, 100)}%` }}
                                    />
                                  </div>
                                </div>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="bg-muted/20">
                                <td colSpan={3} className="px-12 py-4">
                                  <div className="space-y-3">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Project Details</h4>
                                    <div className="grid gap-2">
                                      {app.projects.map((proj, pIdx) => (
                                        <div key={pIdx} className="bg-card/50 rounded-lg p-3 border border-border/50 flex items-center justify-between">
                                          <div className="flex flex-col">
                                            <span className="text-sm font-medium">{proj.project}</span>
                                            <span className="text-[10px] text-muted-foreground font-mono">
                                              Last active: {new Date(proj.lastUsed).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
                                            </span>
                                          </div>
                                          <div className="flex gap-4">
                                            <div className="flex flex-col items-end">
                                              <span className="text-xs font-bold">{(proj.minutesUsed || 0).toFixed(1)}m</span>
                                              <span className="text-[10px] text-muted-foreground">Time</span>
                                            </div>
                                            <div className="flex flex-col items-end">
                                              <span className="text-xs font-bold">{proj.activityCount}</span>
                                              <span className="text-[10px] text-muted-foreground">Events</span>
                                            </div>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )
                            }
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* System Idle Logs Section */}
              {systemIdleLogs && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <RefreshCw className="h-5 w-5 text-amber-500" />
                      <h3 className="text-lg font-semibold">System Idle Logs</h3>
                    </div>
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      <span>Total Idle: <strong>{(systemIdleLogs.summary?.totalIdleMinutes || 0).toFixed(1)}m</strong></span>
                      <span>Periods: <strong>{systemIdleLogs.summary?.totalIdlePeriods || 0}</strong></span>
                    </div>
                  </div>

                  {systemIdleLogs.idlePeriods.length > 0 ? (
                    <div className="bg-card rounded-xl border-none shadow-sm overflow-hidden overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[500px]">
                        <thead>
                          <tr className="bg-muted/50 border-b border-border/50">
                            <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Start Time</th>
                            <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">End Time</th>
                            <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Duration</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                          {systemIdleLogs.idlePeriods.map((period, idx) => (
                            <tr key={idx} className="hover:bg-amber-50/30 transition-colors">
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm font-medium">
                                  {new Date(period.idleStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
                                </div>
                                <div className="text-[10px] text-muted-foreground">
                                  {new Date(period.idleStart).toLocaleDateString()}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                {period.idleEnd ? (
                                  <>
                                    <div className="text-sm">
                                      {new Date(period.idleEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
                                    </div>
                                    <div className="text-[10px] text-muted-foreground">
                                      {new Date(period.idleEnd).toLocaleDateString()}
                                    </div>
                                  </>
                                ) : (
                                  <Badge variant="outline" className="text-[10px] animate-pulse">Ongoing</Badge>
                                )}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <Badge variant="secondary" className="bg-amber-100 text-amber-700 hover:bg-amber-100 border-none font-mono text-[10px]">
                                  {((period.idleDurationSeconds || 0) / 60).toFixed(1)}m
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="bg-muted/20 rounded-xl p-8 text-center text-sm text-muted-foreground italic border border-dashed">
                      No system idle periods detected in this timeframe.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

