import { formatDistanceToNowStrict } from "date-fns";
import { Dot } from "@/components/page/Page";
import { parseUtc } from "@/lib/utcDate";
import { fetchPresence, type PresenceEntry } from "./api";
import { ReportPage, type ReportStat } from "./ReportPage";
import { nameColumn, plural } from "./reportParts";
import { isForgotten } from "./sessionStatus";

const STATES = {
  working: { label: "Working", dot: "bg-success", rank: 0 },
  online: { label: "Online, not checked in", dot: "bg-brand", rank: 1 },
  forgotten: { label: "Never checked out", dot: "bg-destructive", rank: 2 },
  offline: { label: "Offline", dot: "bg-border", rank: 3 },
};

function stateOf(row: PresenceEntry): keyof typeof STATES {
  if (row.hasActiveSession) return isForgotten(row.activeSince) ? "forgotten" : "working";
  return row.isLogin ? "online" : "offline";
}

export default function PresenceReport() {
  return (
    <ReportPage<PresenceEntry>
      id="presence"
      load={fetchPresence}
      stats={(rows) => {
        const count = (state: keyof typeof STATES) => rows.filter((row) => stateOf(row) === state).length;
        const stats: ReportStat[] = [
          { value: count("working"), label: "working" },
          { value: count("online"), label: "online, not checked in" },
          { value: count("offline"), label: "offline" },
        ];
        if (count("forgotten")) stats.push({ value: count("forgotten"), label: "never checked out", alert: true });
        return [...stats, { value: rows.length, label: `${plural(rows.length, "person", "people")} in total` }];
      }}
      columns={() => [
        nameColumn("Employee", (row) => row.userName, undefined, (row) => row.email),
        {
          id: "state",
          accessorFn: (row) => STATES[stateOf(row)].rank,
          header: "Status",
          cell: ({ row }) => {
            const state = STATES[stateOf(row.original)];
            return <span className="flex items-center gap-2 whitespace-nowrap"><Dot className={state.dot} />{state.label}</span>;
          },
        },
        {
          id: "since",
          accessorFn: (row) => (row.hasActiveSession ? row.activeSince ?? undefined : undefined),
          sortUndefined: "last",
          header: "Checked in",
          cell: ({ row: { original: row } }) => {
            const since = row.hasActiveSession ? parseUtc(row.activeSince) : null;
            return since ? formatDistanceToNowStrict(since, { addSuffix: true }) : "–";
          },
        },
      ]}
      rowId={(row) => row.userId}
      sort={[{ id: "state", desc: false }, { id: "name", desc: false }]}
      minWidth={640}
      empty={{ title: "No employees yet" }}
    />
  );
}
