import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Message } from "@/components/page/Page";
import type { TaskMeeting } from "../taskDetailsTypes";

interface TaskMeetingTabProps {
  meetings: TaskMeeting[];
  meetingsLoading: boolean;
  onOpenSchedule: () => void;
}

export function TaskMeetingTab({ meetings, meetingsLoading, onOpenSchedule }: TaskMeetingTabProps) {
  if (meetingsLoading) return <Skeleton className="h-40 w-full rounded-lg" />;
  if (meetings.length === 0) {
    return (
      <div className="rounded-lg border bg-card">
        <Message title="No meetings scheduled" description="Plan a call or review for this task." action={{ label: "Schedule meeting", onClick: onOpenSchedule }} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button variant="outline" onClick={onOpenSchedule}>Schedule meeting</Button>
      </div>
      <ul className="divide-y rounded-lg border bg-card text-sm">
        {meetings.map((meeting) => (
          <li key={meeting.id} className="flex items-start gap-4 px-[18px] py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{meeting.title}</p>
              <p className="text-muted-foreground">
                {meeting.date} at {meeting.time}
                {meeting.participants && `, with ${meeting.participants}`}
              </p>
              {meeting.notes && <p className="mt-1.5 whitespace-pre-wrap break-words">{meeting.notes}</p>}
            </div>
            {/^https?:/i.test(meeting.url) && (
              <Button variant="outline" size="sm" className="shrink-0 text-sm" onClick={() => window.open(meeting.url, "_blank", "noopener,noreferrer")}>
                Join
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
