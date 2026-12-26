import { Dot } from "@/components/page/Page";
import { fetchAttendance, type AttendanceEntry } from "./api";
import { SessionDetail } from "./ReportDetails";
import { ReportPage, type ReportStat } from "./ReportPage";
import { dateColumn, hoursText, nameColumn, numberColumn, plural, timeText, total } from "./reportParts";
import { sessionStatus } from "./sessionStatus";

export default function AttendanceReport() {
  return (
    <ReportPage<AttendanceEntry>
      id="attendance-register"
      period="month"
      load={fetchAttendance}
      stats={(rows) => {
        const people = new Set(rows.map((row) => row.userId)).size;
        const forgotten = rows.filter((row) => sessionStatus(row).key === "forgotten").length;
        const stats: ReportStat[] = [
          { value: rows.length, label: plural(rows.length, "session") },
          { value: people, label: plural(people, "employee") },
          { value: hoursText(total(rows, (row) => row.workingHours)), label: "working" },
        ];
        if (forgotten) stats.push({ value: forgotten, label: "never checked out", alert: true });
        return stats;
      }}
      columns={(_rows, open) => [
        nameColumn("Employee", (row) => row.userName, open),
        dateColumn("date", "Date", (row) => row.sessionDate),
        { id: "in", accessorFn: (row) => row.checkInTime ?? undefined, sortUndefined: "last", header: "Check-in", cell: ({ row }) => timeText(row.original.checkInTime) },
        { id: "out", accessorFn: (row) => row.checkOutTime ?? undefined, sortUndefined: "last", header: "Check-out", cell: ({ row }) => timeText(row.original.checkOutTime) },
        numberColumn("working", "Working", (row) => row.workingHours, hoursText),
        numberColumn("break", "Break and lunch", (row) => row.breakHours + row.lunchHours, hoursText),
        {
          id: "status",
          accessorFn: (row) => sessionStatus(row).label,
          header: "Status",
          meta: { className: "pl-8" },
          cell: ({ row }) => {
            const status = sessionStatus(row.original);
            return <span className="flex items-center gap-2 whitespace-nowrap"><Dot className={status.dot} />{status.label}</span>;
          },
        },
      ]}
      rowId={(row) => row.sessionId}
      sort={[{ id: "in", desc: true }]}
      minWidth={900}
      detail={(row) => <SessionDetail sessionId={row.sessionId} userName={row.userName} date={row.sessionDate} />}
      empty={{ title: "Nobody checked in during this period" }}
      note={(rows) => rows.some((row) => sessionStatus(row).key === "forgotten") && "A session with no check-out counts as 0 hours after 16 hours."}
    />
  );
}
