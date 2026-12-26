import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActivityReport } from "../types";

export function ReportEmailsTab({ report }: { report: ActivityReport }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">Emails</CardTitle>
      </CardHeader>
      <CardContent>
        {report.emails && report.emails.length > 0 ? (
          <div className="space-y-4">
            {report.emails.map((email) => (
              <div key={email.id} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium">{email.subject}</p>
                  <p className="text-xs text-muted-foreground">{email.date}</p>
                </div>
                <p className="text-xs text-muted-foreground mb-2">
                  From: {email.from} → To: {email.to}
                </p>
                <p className="text-xs text-muted-foreground">{email.body}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <p className="text-xs">No emails yet</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

