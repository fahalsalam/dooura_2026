import { PageShimmer } from "@/components/ui/content-shimmer";
import { useParams, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { ReportDetailsView } from "./components/ReportDetailsView";
import { ActivityReport } from "./types";

// This would typically come from an API or context
// For now, we'll use localStorage as a temporary solution
const getReportById = (id: string): ActivityReport | null => {
  try {
    const reports = JSON.parse(localStorage.getItem("activityReports") || "[]");
    return reports.find((r: ActivityReport) => r.id === Number(id)) || null;
  } catch (error) {
    console.error("Error loading report:", error);
    return null;
  }
};

export default function ReportDetailsPage() {
  const { reportId } = useParams<{ reportId: string }>();
  const navigate = useNavigate();
  const [report, setReport] = useState<ActivityReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (reportId) {
      // In a real app, this would be an API call
      const foundReport = getReportById(reportId);
      setReport(foundReport);
      setLoading(false);
    }
  }, [reportId]);

  const handleBack = () => {
    navigate("/app/activities");
  };

  const handleEdit = (report: ActivityReport) => {
    // Navigate to edit page or open edit dialog
    console.log("Edit report", report.id);
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <PageShimmer />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4">
        <p className="text-sm text-muted-foreground">Report not found</p>
        <button
          onClick={handleBack}
          className="text-sm text-primary hover:underline"
        >
          Back to Activities
        </button>
      </div>
    );
  }

  return (
    <ReportDetailsView
      report={report}
      onBack={handleBack}
      onEdit={handleEdit}
    />
  );
}

