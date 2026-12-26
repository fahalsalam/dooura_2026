import { fetchScorecard, type ScorecardEntry } from "./api";
import { MemberDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { hoursText, meterColumn, nameColumn, numberColumn, percent, plural, total } from "./reportParts";

export default function ScorecardReport() {
  return (
    <ReportPage<ScorecardEntry>
      id="individual-scorecard"
      period="year"
      byProject
      load={fetchScorecard}
      stats={(rows) => {
        const actions = total(rows, (row) => row.activityCount);
        return [
          { value: rows.length, label: plural(rows.length, "employee") },
          { value: hoursText(total(rows, (row) => row.loggedHours)), label: "logged" },
          { value: actions, label: plural(actions, "action") },
        ];
      }}
      columns={(_rows, open) => [
        nameColumn("Employee", (row) => row.userName, open, (row) => row.email),
        meterColumn("completed", "Tasks completed", (row) => row.completedTasks, (value, row) => `${value} of ${row.assignedTasks}`, (row) => percent(row.completedTasks, row.assignedTasks), () => "bg-success"),
        numberColumn("logged", "Logged", (row) => row.loggedHours, hoursText),
        numberColumn("activity", "Actions", (row) => row.activityCount),
      ]}
      rowId={(row) => row.userId}
      sort={[{ id: "logged", desc: true }]}
      detail={(row, scope) => <MemberDetail userId={row.userId} userName={row.userName} scope={scope} />}
      empty={{ title: "Nothing recorded in this period" }}
      note="Hours and actions are for the chosen period. Task counts are for all tasks so far. An action is any change on a task, such as a status change, comment or timer."
    />
  );
}
