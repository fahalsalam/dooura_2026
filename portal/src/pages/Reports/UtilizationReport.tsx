import { fetchUtilization, type UtilizationEntry } from "./api";
import { MemberDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { hoursText, meterColumn, nameColumn, numberColumn, percent, total } from "./reportParts";

export default function UtilizationReport() {
  return (
    <ReportPage<UtilizationEntry>
      id="utilization"
      period="month"
      load={fetchUtilization}
      stats={(rows) => {
        // People who never checked in would push the company figure above what anyone reached.
        const present = rows.filter((row) => row.workingHours > 0);
        const working = total(present, (row) => row.workingHours);
        const logged = total(present, (row) => row.loggedHours);
        return [
          { value: working > 0 ? `${percent(logged, working)}%` : "–", label: "utilization" },
          { value: hoursText(logged), label: "on tasks" },
          { value: hoursText(working), label: "checked in" },
        ];
      }}
      columns={(_rows, open) => [
        nameColumn("Employee", (row) => row.userName, open),
        meterColumn("utilization", "Utilization", (row) => row.utilizationPct, (value, row) => (row.workingHours > 0 ? `${value}%` : "–"), (row) => row.utilizationPct),
        numberColumn("logged", "On tasks", (row) => row.loggedHours, hoursText),
        numberColumn("working", "Checked in", (row) => row.workingHours, hoursText),
      ]}
      rowId={(row) => row.userId}
      sort={[{ id: "utilization", desc: true }]}
      detail={(row, scope) => <MemberDetail userId={row.userId} userName={row.userName} scope={scope} />}
      empty={{ title: "No hours in this period" }}
      note="Utilization is time on tasks, including timers still running, divided by working time after check-in without breaks. People who did not check in have no value and are left out of the totals."
    />
  );
}
