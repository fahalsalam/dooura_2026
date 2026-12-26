import { fetchWorkload, type WorkloadEntry } from "./api";
import { MemberDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { hoursText, meterColumn, nameColumn, numberColumn, percent, plural, total } from "./reportParts";

const openTasks = (row: WorkloadEntry) => row.assignedTasks - row.completedTasks;

export default function WorkloadReport() {
  return (
    <ReportPage<WorkloadEntry>
      id="workload-balance"
      period="year"
      byProject
      load={fetchWorkload}
      stats={(rows) => [
        { value: rows.length, label: plural(rows.length, "employee") },
        { value: hoursText(total(rows, (row) => row.loggedHours)), label: "logged" },
      ]}
      columns={(rows, open) => {
        const most = Math.max(...rows.map(openTasks));
        return [
          nameColumn("Employee", (row) => row.userName, open),
          meterColumn("open", "Open tasks", openTasks, String, (row) => percent(openTasks(row), most)),
          numberColumn("completed", "Completed", (row) => row.completedTasks),
          numberColumn("assigned", "Assigned", (row) => row.assignedTasks),
          numberColumn("logged", "Logged", (row) => row.loggedHours, hoursText),
        ];
      }}
      rowId={(row) => row.userId}
      sort={[{ id: "open", desc: true }]}
      detail={(row, scope) => <MemberDetail userId={row.userId} userName={row.userName} scope={scope} />}
      empty={{ title: "No assigned tasks or logged time" }}
      note="Hours are for the chosen period. Task counts are for all tasks so far. A task with several assignees counts for each of them."
    />
  );
}
