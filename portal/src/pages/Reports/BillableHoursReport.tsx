import { fetchBillableHours, type BillableEntry } from "./api";
import { ProjectDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { hoursText, meterColumn, nameColumn, percent, plural, textColumn, total } from "./reportParts";

export default function BillableHoursReport() {
  return (
    <ReportPage<BillableEntry>
      id="billable-hours"
      period="year"
      byProject
      load={fetchBillableHours}
      stats={(rows) => [
        { value: hoursText(total(rows, (row) => row.loggedHours)), label: "logged" },
        { value: rows.length, label: plural(rows.length, "project") },
      ]}
      columns={(rows, open) => {
        const most = Math.max(...rows.map((row) => row.loggedHours));
        return [
          nameColumn("Project", (row) => row.projectName, open),
          textColumn("client", "Client", (row) => row.clientName, "max-w-0 w-[24%] truncate"),
          meterColumn("hours", "Logged", (row) => row.loggedHours, hoursText, (row) => percent(row.loggedHours, most)),
        ];
      }}
      rowId={(row) => row.projectId}
      sort={[{ id: "hours", desc: true }]}
      minWidth={640}
      detail={(row) => <ProjectDetail projectId={row.projectId} projectName={row.projectName} />}
      empty={{ title: "No time logged in this period" }}
      note="All time logged on a project counts as billable, because tasks cannot be marked as non-billable."
    />
  );
}
