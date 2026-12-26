import { useMemo } from "react";
import { isWeekend, parseISO } from "date-fns";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { bucketsFor } from "@/lib/reportPeriods";
import { cn } from "@/lib/utils";
import { fetchTimesheet, type TimesheetRow } from "./api";
import { ReportPage, type ReportScope } from "./ReportPage";
import { hoursText, plural, total } from "./reportParts";

export default function TimesheetReport() {
  return (
    <ReportPage<TimesheetRow>
      id="timesheet"
      period="month"
      byProject
      load={fetchTimesheet}
      stats={(rows) => {
        const people = new Set(rows.map((row) => row.userId)).size;
        return [
          { value: hoursText(total(rows, (row) => row.loggedHours)), label: "logged" },
          { value: people, label: plural(people, "employee") },
        ];
      }}
      body={(rows, scope) => <Timesheet rows={rows} scope={scope} />}
      empty={{ title: "No time logged in this period" }}
      note={(rows) => rows.length > 0 && "Hours and minutes logged on tasks. Longer periods are shown per week or per month."}
    />
  );
}

/** 7:05 fits a narrow column where "7h 05m" does not. */
function clock(hours: number): string {
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

function Timesheet({ rows, scope: { fromDate, toDate } }: { rows: TimesheetRow[]; scope: ReportScope }) {
  const { buckets, people, sums } = useMemo(() => {
    const buckets = bucketsFor(fromDate, toDate);
    const byId = new Map<number, { id: number; name: string; sum: number; hours: Map<string, number> }>();
    const sums = new Map<string, number>();
    for (const row of rows) {
      const key = buckets.keyOf(row.day);
      const person = byId.get(row.userId) ?? { id: row.userId, name: row.userName, sum: 0, hours: new Map<string, number>() };
      person.sum += row.loggedHours;
      person.hours.set(key, (person.hours.get(key) ?? 0) + row.loggedHours);
      byId.set(row.userId, person);
      sums.set(key, (sums.get(key) ?? 0) + row.loggedHours);
    }
    return { buckets, sums, people: Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name)) };
  }, [rows, fromDate, toDate]);

  const shade = (key: string) => buckets.unit === "day" && isWeekend(parseISO(key)) && "bg-muted/60";
  const sticky = "sticky left-0 z-10 bg-card";

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <Table aria-label="Timesheet" style={{ minWidth: 260 + buckets.list.length * 54 }}>
        <TableHeader>
          <TableRow>
            <TableHead className={cn(sticky, "w-44 pl-4")}>Employee</TableHead>
            {buckets.list.map(({ key, label }) => <TableHead key={key} className={cn("whitespace-nowrap px-1.5 text-right", shade(key))}>{label}</TableHead>)}
            <TableHead className="w-24 pr-4 text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {people.map((person) => (
            <TableRow key={person.id}>
              <TableCell className={cn(sticky, "h-[46px] max-w-44 truncate py-0 pl-4 font-medium")} title={person.name}>{person.name}</TableCell>
              {buckets.list.map(({ key }) => {
                const hours = person.hours.get(key);
                return (
                  <TableCell key={key} className={cn("px-1.5 py-0 text-right tabular-nums", shade(key))}>
                    {hours ? clock(hours) : <span className="text-muted-foreground/50">–</span>}
                  </TableCell>
                );
              })}
              <TableCell className="py-0 pr-4 text-right font-semibold tabular-nums">{clock(person.sum)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter className="bg-card">
          <TableRow>
            <TableCell className={cn(sticky, "pl-4")}>Total</TableCell>
            {buckets.list.map(({ key }) => <TableCell key={key} className={cn("px-1.5 text-right tabular-nums", shade(key))}>{sums.get(key) ? clock(sums.get(key)!) : ""}</TableCell>)}
            <TableCell className="pr-4 text-right font-semibold tabular-nums">{clock(total(rows, (row) => row.loggedHours))}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
