import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActivityReport } from "../types";

export function ReportTimelineTab({ report }: { report: ActivityReport }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">Activity Timeline</CardTitle>
      </CardHeader>
      <CardContent>
        {report.timeline && report.timeline.length > 0 ? (
          <div className="space-y-4">
            {report.timeline.map((item) => (
              <div key={item.id} className="flex gap-4 pb-4 border-b last:border-0">
                <div className="flex-shrink-0">
                  <div className="h-2 w-2 rounded-full bg-primary mt-2" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">{item.action}</p>
                    <p className="text-xs text-muted-foreground">{item.date}</p>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">by {item.user}</p>
                  {item.details && (
                    <p className="text-xs text-muted-foreground mt-2">
                      {item.details}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <p className="text-xs">No timeline entries yet</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

