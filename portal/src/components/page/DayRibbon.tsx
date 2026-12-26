import { addHours, format, startOfDay } from "date-fns";
import { cn } from "@/lib/utils";

export interface RibbonBlock {
  start: Date;
  end: Date;
  /** false = the person was active with no task timer running. */
  onTask: boolean;
  label: string;
}

export interface DayAxis {
  start: number;
  end: number;
  ticks: Date[];
}

/** 9 am to 6 pm, widened to whole hours when someone worked earlier or later. */
export function dayAxis(day: Date, blocks: { start: Date; end: Date }[]): DayAxis {
  const midnight = startOfDay(day).getTime();
  const hour = 3600 * 1000;
  let from = 9;
  let to = 18;
  for (const block of blocks) {
    from = Math.min(from, Math.floor((block.start.getTime() - midnight) / hour));
    to = Math.max(to, Math.ceil((block.end.getTime() - midnight) / hour));
  }
  from = Math.max(0, from);
  to = Math.min(24, to);
  const step = [3, 4, 6].find((hours) => (to - from) / hours <= 4) ?? 6;
  const ticks: Date[] = [];
  for (let h = from; h <= to; h += step) ticks.push(addHours(midnight, h));
  return { start: midnight + from * hour, end: midnight + to * hour, ticks };
}

const position = (axis: DayAxis, at: number) => ((at - axis.start) / (axis.end - axis.start)) * 100;

export function RibbonScale({ axis }: { axis: DayAxis }) {
  return (
    <div aria-hidden className="relative h-4 text-xs text-muted-foreground">
      {axis.ticks.map((tick, index) => {
        const left = position(axis, tick.getTime());
        return (
          <span
            key={tick.getTime()}
            // Phones only have room for the first and last label.
            className={cn("absolute whitespace-nowrap", index > 0 && index < axis.ticks.length - 1 && "max-sm:hidden", left > 95 ? "-translate-x-full" : left > 5 && "-translate-x-1/2")}
            style={{ left: `${left}%` }}
          >
            {format(tick, "h aaa")}
          </span>
        );
      })}
    </div>
  );
}

export function DayRibbon({ axis, blocks, now, onHover }: { axis: DayAxis; blocks: RibbonBlock[]; now?: Date; onHover?: (label: string) => void }) {
  return (
    <div className="relative h-5 rounded-[3px] bg-track">
      <div className="absolute inset-0 overflow-hidden rounded-[3px]">
        {blocks.map((block) => {
          const left = position(axis, block.start.getTime());
          return (
            <div
              key={block.start.getTime()}
              title={block.label}
              onMouseEnter={onHover && (() => onHover(block.label))}
              className={cn("absolute inset-y-0 min-w-[2px] hover:brightness-110", block.onTask ? "bg-brand" : "bg-warning")}
              style={{ left: `${left}%`, width: `${position(axis, block.end.getTime()) - left}%` }}
            />
          );
        })}
      </div>
      {now && now.getTime() > axis.start && now.getTime() < axis.end && (
        <div aria-hidden className="absolute -inset-y-2 w-0.5 bg-foreground" style={{ left: `${position(axis, now.getTime())}%` }} />
      )}
    </div>
  );
}
