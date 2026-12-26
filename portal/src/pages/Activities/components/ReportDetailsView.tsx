import { useState } from "react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { ActivityReport } from "../types";
import { ReportHeader } from "./ReportHeader";
import { ReportOverviewTab } from "./ReportOverviewTab";
import { ReportTimelineTab } from "./ReportTimelineTab";
import { ReportNotesTab } from "./ReportNotesTab";
import { ReportAttachmentsTab } from "./ReportAttachmentsTab";
import { ReportEmailsTab } from "./ReportEmailsTab";

interface ReportDetailsViewProps {
  report: ActivityReport;
  onBack: () => void;
  onEdit?: (report: ActivityReport) => void;
}

export function ReportDetailsView({
  report,
  onBack,
  onEdit,
}: ReportDetailsViewProps) {
  const [activeTab, setActiveTab] = useState("overview");

  return (
    <div className="h-full flex flex-col bg-background">
      <ReportHeader
        report={report}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onBack={onBack}
        onEdit={onEdit}
      />

      {/* Content */}
      <div className="flex-1 overflow-auto p-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsContent value="overview" className="mt-0">
            <ReportOverviewTab report={report} />
          </TabsContent>

          <TabsContent value="timeline" className="mt-0">
            <ReportTimelineTab report={report} />
          </TabsContent>

          <TabsContent value="notes" className="mt-0">
            <ReportNotesTab report={report} />
          </TabsContent>

          <TabsContent value="attachments" className="mt-0">
            <ReportAttachmentsTab report={report} />
          </TabsContent>

          <TabsContent value="emails" className="mt-0">
            <ReportEmailsTab report={report} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
