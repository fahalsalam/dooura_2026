import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import { ActivityReport } from "../types";

export function ReportAttachmentsTab({ report }: { report: ActivityReport }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">Attachments</CardTitle>
      </CardHeader>
      <CardContent>
        {report.attachments && report.attachments.length > 0 ? (
          <div className="space-y-2">
            {report.attachments.map((attachment) => (
              <div
                key={attachment.id}
                className="flex items-center justify-between border rounded-lg p-3"
              >
                <div className="flex items-center gap-3">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">{attachment.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Uploaded by {attachment.uploadedBy} on {attachment.uploadedAt}
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm">
                  Download
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <p className="text-xs">No attachments yet</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

