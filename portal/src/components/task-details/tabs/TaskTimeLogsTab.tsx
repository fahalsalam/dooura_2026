import { useMemo, type FC } from "react";
import { format, isValid } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Message, Panel } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import type { TaskTimerLogItem } from "@/services/task-details-service";

interface TaskTimeLogsTabProps {
  logs: TaskTimerLogItem[];
  loading: boolean;
}

/** One worked interval derived from the timer log. */
interface Segment {
  key: string;
  userName: string;
  start: Date;
  end: Date | null;
  durationMs: number;
  endedBy: 'pause' | 'stop' | 'running';
  note: string;
}

/**
 * Each `pause` / `stop` row carries its own worked interval (startTime → endTime).
 * A trailing `start` (with nothing after it) is a session still running now.
 */
function buildSegments(logs: TaskTimerLogItem[]): Segment[] {
  const asc = [...logs].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
  const segments: Segment[] = [];

  asc.forEach((log, i) => {
    const act = log.action.toLowerCase();
    if ((act === 'pause' || act === 'stop') && log.startTime && log.endTime) {
      segments.push({
        key: `${act}-${i}-${log.occurredAt.getTime()}`,
        userName: log.userName || 'User',
        start: log.startTime,
        end: log.endTime,
        durationMs: Math.max(0, log.endTime.getTime() - log.startTime.getTime()),
        endedBy: act as 'pause' | 'stop',
        note: log.note || '',
      });
    }
  });

  const latest = asc[asc.length - 1];
  if (latest && latest.action.toLowerCase() === 'start') {
    const start = latest.startTime && isValid(latest.startTime) ? latest.startTime : latest.occurredAt;
    segments.push({
      key: `running-${latest.occurredAt.getTime()}`,
      userName: latest.userName || 'User',
      start,
      end: null,
      durationMs: Math.max(0, Date.now() - start.getTime()),
      endedBy: 'running',
      note: latest.note || '',
    });
  }

  return segments.sort((a, b) => b.start.getTime() - a.start.getTime());
}

const formatTime = (date: Date) => (isValid(date) ? format(date, "HH:mm") : "–");
const secondsOf = (segments: Segment[]) => segments.reduce((sum, segment) => sum + segment.durationMs, 0) / 1000;

export const TaskTimeLogsTab: FC<TaskTimeLogsTabProps> = ({ logs, loading }) => {
  const days = useMemo(() => {
    const map = new Map<string, Segment[]>();
    for (const segment of buildSegments(logs)) {
      const day = isValid(segment.start) ? format(segment.start, "EEEE, d MMMM") : "Unknown day";
      map.set(day, [...(map.get(day) ?? []), segment]);
    }
    return Array.from(map.entries());
  }, [logs]);

  if (loading) return <Skeleton className="h-48 w-full rounded-lg" />;
  if (days.length === 0) {
    return (
      <div className="rounded-lg border bg-card">
        <Message title="No time tracked yet" description="Start the timer to log a session." />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {days.map(([day, segments]) => (
        <Panel key={day} title={day} aside={<span className="text-sm tabular-nums text-muted-foreground">{formatDuration(secondsOf(segments))}</span>}>
          <ul className="divide-y border-t text-sm">
            {segments.map((segment) => (
              <li key={segment.key} className="flex items-start gap-4 px-[18px] py-2.5">
                <span className="w-28 shrink-0 tabular-nums text-muted-foreground">
                  {formatTime(segment.start)} to {segment.end ? formatTime(segment.end) : "now"}
                </span>
                <span className="min-w-0 flex-1">
                  {segment.userName}
                  {segment.note && <span className="block break-words text-muted-foreground">{segment.note}</span>}
                </span>
                <span className="shrink-0 tabular-nums">
                  {formatDuration(segment.durationMs / 1000)}
                  {segment.endedBy === "running" && <span className="text-muted-foreground">, running</span>}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ))}
    </div>
  );
};

export default TaskTimeLogsTab;
