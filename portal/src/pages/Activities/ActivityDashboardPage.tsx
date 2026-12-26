import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActivityReport } from "./types";
import { ActivityMetricsGrid } from "./components/ActivityMetricsGrid";
import { ActivityCharts } from "./components/ActivityCharts";
import { RecentReportsSection } from "./components/RecentReportsSection";

// This would typically come from an API or context
// For now, we'll use localStorage as a temporary solution
const getReports = (): ActivityReport[] => {
  try {
    return JSON.parse(localStorage.getItem("activityReports") || "[]");
  } catch (error) {
    console.error("Error loading reports:", error);
    return [];
  }
};

export default function ActivityDashboardPage() {
  const navigate = useNavigate();
  const reports = getReports();

  const stats = useMemo(() => {
    const total = reports.length;
    const open = reports.filter((r) => r.status === "open").length;
    const inProgress = reports.filter((r) => r.status === "in-progress").length;
    const closed = reports.filter((r) => r.status === "closed").length;
    return { total, open, inProgress, closed };
  }, [reports]);

  const dashboardMetrics = useMemo(() => {
    return {
      totalReports: stats.total,
      openReports: stats.open,
      inProgressReports: stats.inProgress,
      closedReports: stats.closed,
      averageResolutionTime: 2.5,
      completionRate: stats.total > 0 ? Math.round((stats.closed / stats.total) * 100) : 0,
    };
  }, [stats]);

  const reportsByDate = useMemo(() => {
    const dateMap = new Map<string, number>();
    reports.forEach((report) => {
      const date = report.date;
      dateMap.set(date, (dateMap.get(date) || 0) + 1);
    });
    return Array.from(dateMap.entries())
      .map(([date, reports]) => ({ date, reports }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7);
  }, [reports]);

  const reportsByStatus = useMemo(() => {
    return [
      { status: "Open", count: stats.open },
      { status: "In Progress", count: stats.inProgress },
      { status: "Closed", count: stats.closed },
    ];
  }, [stats]);

  const reportsBySupportType = useMemo(() => {
    const typeMap = new Map<string, number>();
    reports.forEach((report) => {
      report.supportTypes.forEach((type) => {
        typeMap.set(type, (typeMap.get(type) || 0) + 1);
      });
    });
    return Array.from(typeMap.entries()).map(([type, count]) => ({
      type: type.charAt(0).toUpperCase() + type.slice(1),
      count,
    }));
  }, [reports]);

  const recentReports = useMemo(() => {
    return [...reports]
      .sort((a, b) => {
        const dateA = new Date(`${a.date} ${a.reportedTime || "00:00"}`).getTime();
        const dateB = new Date(`${b.date} ${b.reportedTime || "00:00"}`).getTime();
        return dateB - dateA;
      })
      .slice(0, 5);
  }, [reports]);

  const handleViewReport = (report: ActivityReport) => {
    navigate(`/app/activities/${report.id}`);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-muted/10">
      <div className="px-6 pb-2 border-b">
        <div className="flex items-center justify-between gap-3 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate("/app/activities")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
                Activity Reports Dashboard
              </h1>
              <p className="text-sm text-muted-foreground">
                Overview and analytics of activity reports
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4">
        <div className="space-y-3 py-4">
          <ActivityMetricsGrid metrics={dashboardMetrics} />
          <ActivityCharts
            reportsByDate={reportsByDate}
            reportsByStatus={reportsByStatus}
            reportsBySupportType={reportsBySupportType}
          />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <RecentReportsSection
              recentReports={recentReports}
              onViewReport={handleViewReport}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

