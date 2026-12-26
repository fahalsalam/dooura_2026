import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActivityReport } from "../types";

export function ReportNotesTab({ report }: { report: ActivityReport }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">Notes</CardTitle>
      </CardHeader>
      <CardContent>
        {report.notes && report.notes.length > 0 ? (
          <div className="space-y-4">
            {report.notes.map((note) => (
              <div key={note.id} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium">{note.user}</p>
                  <p className="text-xs text-muted-foreground">{note.date}</p>
                </div>
                <p className="text-xs text-muted-foreground">{note.content}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <p className="text-xs">No notes yet</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

