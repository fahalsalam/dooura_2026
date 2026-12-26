import { fetchIdleBreak, type IdleBreakEntry } from "./api";
import { ReportPage } from "./ReportPage";
import { hoursText, meterColumn, nameColumn, numberColumn, percent, total } from "./reportParts";

export default function IdleBreakReport() {
  return (
    <ReportPage<IdleBreakEntry>
      id="idle-break"
      period="month"
      load={fetchIdleBreak}
      stats={(rows) => {
        const away = total(rows, (row) => row.idleHours);
        const working = total(rows, (row) => row.workingHours);
        return [
          { value: `${percent(away, away + working)}%`, label: "of the day on break or lunch" },
          { value: hoursText(away), label: "break and lunch" },
          { value: hoursText(working), label: "working" },
        ];
      }}
      columns={() => [
        nameColumn("Employee", (row) => row.userName),
        meterColumn("share", "Break share", (row) => row.idlePct, (value) => `${value}%`, (row) => row.idlePct, () => "bg-warning"),
        numberColumn("break", "Break", (row) => row.breakHours, hoursText),
        numberColumn("lunch", "Lunch", (row) => row.lunchHours, hoursText),
        numberColumn("working", "Working", (row) => row.workingHours, hoursText),
        numberColumn("sessions", "Sessions", (row) => row.sessions),
      ]}
      rowId={(row) => row.userId}
      sort={[{ id: "share", desc: true }]}
      empty={{ title: "Nobody checked in during this period" }}
      note="Counts the breaks people started themselves. Time without keyboard or mouse activity is not part of this report."
    />
  );
}
