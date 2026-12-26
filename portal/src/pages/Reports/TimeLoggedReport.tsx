import { fetchTimeLogged, type TimeLoggedEntry } from "./api";
import { MemberDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { hoursText, meterColumn, nameColumn, numberColumn, percent, plural, total } from "./reportParts";

export default function TimeLoggedReport() {
  return (
    <ReportPage<TimeLoggedEntry>
      id="time-logged"
      period="year"
      byProject
      load={fetchTimeLogged}
      stats={(rows) => [
        { value: hoursText(total(rows, (row) => row.loggedHours)), label: "logged" },
        { value: rows.length, label: plural(rows.length, "employee") },
      ]}
      columns={(rows, open) => {
        const most = Math.max(...rows.map((row) => row.loggedHours));
        return [
          nameColumn("Employee", (row) => row.userName, open, (row) => row.email),
          meterColumn("logged", "Logged", (row) => row.loggedHours, hoursText, (row) => percent(row.loggedHours, most)),
          numberColumn("tasks", "Tasks", (row) => row.taskCount),
          numberColumn("projects", "Projects", (row) => row.projectCount),
          numberColumn("days", "Active days", (row) => row.activeDays),
        ];
      }}
      rowId={(row) => row.userId}
      sort={[{ id: "logged", desc: true }]}
      detail={(row, scope) => <MemberDetail userId={row.userId} userName={row.userName} scope={scope} />}
      empty={{ title: "No time logged in this period", description: "Choose a longer period to see more." }}
    />
  );
}
