import { format, isValid } from "date-fns";
import { fetchMeetings, type MeetingEntry } from "./api";
import { ReportPage } from "./ReportPage";
import { dateText, nameColumn, numberColumn, plural, textColumn } from "./reportParts";

/** The time comes as "HH:mm:ss" and is already local. */
function meetingTime(value: string | null): string {
  const time = value ? new Date(`1970-01-01T${value}`) : null;
  return time && isValid(time) ? `, ${format(time, "h:mm aaa")}` : "";
}
const isLink = (url: string | null): url is string => !!url && /^https?:\/\//i.test(url);

export default function MeetingsReport() {
  return (
    <ReportPage<MeetingEntry>
      id="meetings-summary"
      period="year"
      byProject
      load={fetchMeetings}
      stats={(rows) => {
        const organizers = new Set(rows.map((row) => row.organizer)).size;
        return [
          { value: rows.length, label: plural(rows.length, "meeting") },
          { value: organizers, label: plural(organizers, "organizer") },
        ];
      }}
      columns={() => [
        nameColumn("Meeting", (row) => row.title),
        {
          id: "date",
          accessorFn: (row) => (row.meetingDate ? `${row.meetingDate.slice(0, 10)} ${row.meetingTime ?? ""}` : undefined),
          sortUndefined: "last",
          header: "Date",
          meta: { className: "whitespace-nowrap" },
          cell: ({ row }) => (row.original.meetingDate ? dateText(row.original.meetingDate) + meetingTime(row.original.meetingTime) : "–"),
        },
        textColumn("organizer", "Organizer", (row) => row.organizer),
        textColumn("project", "Project", (row) => row.projectName),
        numberColumn("people", "Participants", (row) => row.participantCount),
        {
          id: "link",
          enableSorting: false,
          header: () => <span className="sr-only">Link</span>,
          meta: { className: "whitespace-nowrap pr-4 text-right" },
          cell: ({ row: { original: row } }) =>
            isLink(row.meetingUrl) && (
              <a href={row.meetingUrl} target="_blank" rel="noreferrer" aria-label={`Open the link for ${row.title}`} className="rounded-sm font-medium text-brand-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Open link
              </a>
            ),
        },
      ]}
      rowId={(row) => row.meetingId}
      sort={[{ id: "date", desc: true }]}
      minWidth={900}
      empty={{ title: "No meetings in this period", description: "Meetings are added on the Meetings tab of a task." }}
    />
  );
}
