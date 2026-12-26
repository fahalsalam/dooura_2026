import { useState } from "react";
import { format } from "date-fns";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatDuration } from "@/lib/formatDuration";
import { BREAK_TYPES, type WorkSessionControls } from "./useWorkSession";

export const STATE_META = {
  working: { label: "Working", dot: "bg-brand" },
  break: { label: "On a break", dot: "bg-warning" },
  lunch: { label: "At lunch", dot: "bg-warning" },
  idle: { label: "Not checked in", dot: "bg-neutral-mark" },
} as const;

/** Check in, or break and check-out, depending on where the day is. */
export function WorkSessionActions({ session }: { session: WorkSessionControls }) {
  const [leaving, setLeaving] = useState(false);
  const { busy, currentState, current } = session;

  if (!session.checkedIn || !current) {
    return (
      <Button disabled={busy || !session.isReady} onClick={() => void session.checkIn()}>
        {busy ? "Checking in…" : "Check in"}
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {currentState === "working" ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="shadow-none" disabled={busy}>Take a break</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44">
            <DropdownMenuItem onSelect={() => void session.takeBreak("Lunch")}>Lunch</DropdownMenuItem>
            <DropdownMenuSeparator />
            {BREAK_TYPES.map((type) => (
              <DropdownMenuItem key={type} onSelect={() => void session.takeBreak(type)}>{type}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Button disabled={busy} onClick={() => void session.resume()}>{currentState === "lunch" ? "End lunch" : "End break"}</Button>
      )}
      <Button variant="outline" className="shadow-none" disabled={busy} onClick={() => setLeaving(true)}>Check out</Button>

      <AlertDialog open={leaving} onOpenChange={(open) => !busy && setLeaving(open)}>
        <AlertDialogContent className="sm:max-w-[420px]">
          <AlertDialogHeader>
            <AlertDialogTitle>Check out for today?</AlertDialogTitle>
            <AlertDialogDescription>This saves your hours, pauses any running task timer and signs you out.</AlertDialogDescription>
          </AlertDialogHeader>
          <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-2 text-sm [&_dt]:text-muted-foreground">
            <dt>Checked in</dt>
            <dd>{format(current.checkInTime, "h:mm aaa")}</dd>
            <dt>Worked</dt>
            <dd>{formatDuration(session.workingMs / 1000)}</dd>
            <dt>Breaks</dt>
            <dd>{formatDuration((session.totalBreakMs + (currentState === "break" ? session.breakMs : 0)) / 1000)}</dd>
            <dt>Lunch</dt>
            <dd>{formatDuration((session.totalLunchMs + (currentState === "lunch" ? session.breakMs : 0)) / 1000)}</dd>
          </dl>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Stay checked in</AlertDialogCancel>
            <Button disabled={busy} onClick={async () => { if (await session.finish()) setLeaving(false); }}>
              {busy ? "Checking out…" : "Check out"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
