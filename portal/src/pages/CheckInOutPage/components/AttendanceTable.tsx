import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { dateText, hoursText, timeText } from "@/pages/Reports/reportParts";
import type { AttendanceRow } from "../types";
import { statusTone } from "../utils";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const letters =
    parts.length === 1 ? parts[0].slice(0, 2) : `${parts[0][0]}${parts[parts.length - 1][0]}`;
  return letters.toUpperCase();
}

interface AttendanceTableProps {
  rows: AttendanceRow[];
  onOpen?: (row: AttendanceRow) => void;
}

export function AttendanceTable({ rows, onOpen }: AttendanceTableProps) {
  return (
    <div className="h-full overflow-y-auto">
      <Table>
        <TableHeader className="sticky top-0 z-10 bg-muted/60 backdrop-blur">
          <TableRow className="hover:bg-transparent">
            <TableHead className="text-xs font-medium text-foreground">Employee</TableHead>
            <TableHead className="text-xs font-medium text-foreground">Date</TableHead>
            <TableHead className="text-xs font-medium text-foreground">Check-in</TableHead>
            <TableHead className="text-xs font-medium text-foreground">Check-out</TableHead>
            <TableHead className="text-right text-xs font-medium text-foreground">Worked</TableHead>
            <TableHead className="text-right text-xs font-medium text-foreground">Break</TableHead>
            <TableHead className="text-xs font-medium text-foreground">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const tone = statusTone(row);
            return (
              <TableRow
                key={row.sessionId}
                onClick={onOpen ? () => onOpen(row) : undefined}
                className={onOpen ? "cursor-pointer" : undefined}
              >
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="text-[11px]">{initials(row.userName)}</AvatarFallback>
                    </Avatar>
                    <span className="text-[13px] font-medium text-foreground">{row.userName}</span>
                  </div>
                </TableCell>
                <TableCell className="whitespace-nowrap text-[13px] text-muted-foreground">
                  {dateText(row.sessionDate)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-[13px]">{timeText(row.checkInTime)}</TableCell>
                <TableCell className="whitespace-nowrap text-[13px]">
                  {row.checkOutTime ? (
                    timeText(row.checkOutTime)
                  ) : (
                    <span className="text-muted-foreground">Still working</span>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right text-[13px] tabular-nums">
                  {hoursText(row.workingHours)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right text-[13px] tabular-nums text-muted-foreground">
                  {hoursText(row.breakHours)}
                </TableCell>
                <TableCell>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${tone.badge}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                    {tone.label}
                  </span>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

export default AttendanceTable;
