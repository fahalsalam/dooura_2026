import { Input } from "@/components/ui/input";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { formatDuration } from "@/lib/formatDuration";
import { fetchLateShort, type LateShortEntry } from "./api";
import { SessionDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { dateColumn, hoursText, nameColumn, numberColumn, plural, timeText } from "./reportParts";

const DEFAULT_START = "09:00";
const DEFAULT_HOURS = 8;

export default function LateShortReport() {
  const [params, setFilters] = useUrlFilters();
  const shiftStart = params.get("start") || DEFAULT_START;
  const entered = Number(params.get("hours"));
  const standardHours = entered > 0 && entered <= 24 ? entered : DEFAULT_HOURS;

  return (
    <ReportPage<LateShortEntry>
      id="late-short"
      period="month"
      load={(scope) => fetchLateShort({ ...scope, shiftStart, standardHours })}
      filterKey={[shiftStart, standardHours]}
      filters={
        <>
          <label className="flex items-center gap-2 pl-1.5 text-sm">
            Shift starts at
            <Input type="time" value={shiftStart} onChange={(event) => setFilters({ start: event.target.value === DEFAULT_START ? null : event.target.value })} className="w-32 shadow-none" />
          </label>
          <label className="flex items-center gap-2 pl-1.5 text-sm">
            Standard hours
            <Input
              type="number"
              min={1}
              max={24}
              step={0.5}
              placeholder={String(DEFAULT_HOURS)}
              value={params.get("hours") ?? DEFAULT_HOURS}
              // An empty box stays empty while typing; the default applies meanwhile.
              onChange={(event) => setFilters({ hours: event.target.value || " " })}
              className="w-20 shadow-none"
            />
          </label>
        </>
      }
      stats={(rows) => {
        const late = rows.filter((row) => row.isLate).length;
        const short = rows.filter((row) => row.isShort).length;
        return [
          { value: late, label: `late ${plural(late, "check-in")}`, alert: late > 0 },
          { value: short, label: `short ${plural(short, "day")}`, alert: short > 0 },
          { value: rows.length, label: `${plural(rows.length, "session")} in total` },
        ];
      }}
      columns={(_rows, open) => [
        nameColumn("Employee", (row) => row.userName, open),
        dateColumn("date", "Date", (row) => row.sessionDate),
        { id: "in", accessorFn: (row) => row.checkInTime ?? undefined, sortUndefined: "last", header: "Check-in", cell: ({ row }) => timeText(row.original.checkInTime) },
        numberColumn("late", "Late by", (row) => (row.isLate ? row.lateMinutes : 0), (value) => (value > 0 ? <span className="text-destructive">{formatDuration(value * 60)}</span> : "–")),
        numberColumn("working", "Working", (row) => row.workingHours, hoursText),
        {
          id: "short",
          accessorFn: (row) => (row.isShort ? standardHours - row.workingHours : 0),
          header: "Short by",
          meta: { className: "whitespace-nowrap pr-4 text-right tabular-nums" },
          cell: ({ row }) => (row.original.isShort ? <span className="text-destructive">{hoursText(standardHours - row.original.workingHours)}</span> : "–"),
        },
      ]}
      rowId={(row) => row.sessionId}
      sort={[{ id: "in", desc: true }]}
      detail={(row) => <SessionDetail sessionId={row.sessionId} userName={row.userName} date={row.sessionDate} />}
      empty={{ title: "Nobody checked in during this period" }}
      note="The shift start and standard hours above apply to everyone, because employees have no shift of their own in the system. A day still in progress is never marked short; a day that was never checked out counts as 0 hours."
    />
  );
}
