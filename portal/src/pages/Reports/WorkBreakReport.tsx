import { LegendItem } from "@/components/page/Page";
import { fetchWorkBreak, type WorkBreakEntry } from "./api";
import { TimeSplit } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { hoursText, nameColumn, numberColumn, total } from "./reportParts";

export default function WorkBreakReport() {
  return (
    <ReportPage<WorkBreakEntry>
      id="work-vs-break"
      period="month"
      load={fetchWorkBreak}
      stats={(rows) => [
        { value: hoursText(total(rows, (row) => row.workingHours)), label: "working" },
        { value: hoursText(total(rows, (row) => row.breakHours)), label: "on break" },
        { value: hoursText(total(rows, (row) => row.lunchHours)), label: "at lunch" },
      ]}
      columns={() => [
        nameColumn("Employee", (row) => row.userName),
        {
          id: "split",
          enableSorting: false,
          header: () => (
            <span className="flex gap-3 text-foreground">
              <LegendItem className="bg-brand">Working</LegendItem>
              <LegendItem className="bg-warning">Break</LegendItem>
              <LegendItem className="bg-neutral-mark">Lunch</LegendItem>
            </span>
          ),
          meta: { className: "w-[32%] min-w-56" },
          cell: ({ row: { original: row } }) => <TimeSplit working={row.workingHours} rest={row.breakHours} lunch={row.lunchHours} />,
        },
        numberColumn("working", "Working", (row) => row.workingHours, hoursText),
        numberColumn("break", "Break", (row) => row.breakHours, hoursText),
        numberColumn("lunch", "Lunch", (row) => row.lunchHours, hoursText),
        numberColumn("sessions", "Sessions", (row) => row.sessions),
      ]}
      rowId={(row) => row.userId}
      sort={[{ id: "working", desc: true }]}
      empty={{ title: "Nobody checked in during this period" }}
    />
  );
}
