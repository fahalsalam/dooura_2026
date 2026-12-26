import { useState } from "react";
import { format, isValid, parseISO } from "date-fns";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { ControlProps } from "./Field";

/** A calendar day as "yyyy-MM-dd": without a time, it cannot shift between time zones. */
export const dayKey = (date: Date | null | undefined) => (date && isValid(date) ? format(date, "yyyy-MM-dd") : null);

export function DatePicker({
  value,
  onChange,
  clearable,
  min,
  ...control
}: ControlProps & {
  value: string | null;
  onChange: (value: string | null) => void;
  clearable?: boolean;
  /** Earlier days cannot be chosen. */
  min?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? parseISO(value) : undefined;
  const choose = (next: string | null) => {
    onChange(next);
    setOpen(false);
  };
  return (
    // Modal, so it can be used inside a dialog.
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          {...control}
          type="button"
          variant="outline"
          className={cn("w-full justify-between px-3 font-normal shadow-none aria-[invalid]:border-destructive", !selected && "text-muted-foreground")}
        >
          {selected ? format(selected, "d MMM yyyy") : "Choose a date"}
          <CalendarDays className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected ?? (min ? parseISO(min) : undefined)}
          disabled={min ? { before: parseISO(min) } : undefined}
          onSelect={(date) => date && choose(dayKey(date))}
          autoFocus
        />
        <div className="flex justify-between border-t p-2">
          <Button type="button" variant="ghost" size="sm" disabled={!!min && min > (dayKey(new Date()) ?? "")} onClick={() => choose(dayKey(new Date()))}>Today</Button>
          {clearable && selected && <Button type="button" variant="ghost" size="sm" onClick={() => choose(null)}>Clear</Button>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
