import { format } from "date-fns";
import { describeHistory, parseHistoryTime } from "@/lib/taskHistory";
import { fetchActivityLog, type ActivityLogEntry } from "./api";
import { ReportPage } from "./ReportPage";
import { plural, textColumn } from "./reportParts";

const LIMIT = 500;
const entryOf = (row: ActivityLogEntry) => ({ EventType: row.eventType, Title: row.title, Summary: row.summary, OccurredAt: row.occurredAt });

export default function ActivityLogReport() {
  return (
    <ReportPage<ActivityLogEntry>
      id="org-activity-log"
      period="month"
      byProject
      load={fetchActivityLog}
      stats={(rows) => {
        const people = new Set(rows.map((row) => row.actorName)).size;
        return [
          { value: rows.length, label: plural(rows.length, "action") },
          { value: people, label: plural(people, "person", "people") },
        ];
      }}
      columns={() => [
        {
          id: "when",
          accessorFn: (row) => parseHistoryTime(entryOf(row)).getTime(),
          header: "When",
          meta: { className: "whitespace-nowrap pl-4" },
          cell: ({ row }) => format(parseHistoryTime(entryOf(row.original)), "d MMM, h:mm aaa"),
        },
        textColumn("who", "Employee", (row) => row.actorName),
        textColumn("what", "Action", (row) => describeHistory(entryOf(row)) || row.eventType, "max-w-0 w-[34%] truncate"),
        textColumn("task", "Task", (row) => row.taskTitle, "max-w-0 w-[20%] truncate"),
        textColumn("project", "Project", (row) => row.projectName, "max-w-0 w-[14%] truncate"),
      ]}
      rowId={(row) => row.historyId}
      sort={[{ id: "when", desc: true }]}
      minWidth={940}
      empty={{ title: "No activity in this period" }}
      note={(rows) => rows.length === LIMIT && `Showing the latest ${LIMIT} actions. Choose a shorter period or one project to see earlier ones.`}
    />
  );
}
