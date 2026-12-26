import { fetchActivityRanking, type ActivityRankEntry } from "./api";
import { MemberDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { meterColumn, nameColumn, numberColumn, percent, plural, total } from "./reportParts";

const others = (row: ActivityRankEntry) => row.activityCount - row.comments - row.timerEvents - row.statusChanges;

export default function ActivityRankingReport() {
  return (
    <ReportPage<ActivityRankEntry>
      id="activity-ranking"
      period="year"
      byProject
      load={fetchActivityRanking}
      stats={(rows) => {
        const actions = total(rows, (row) => row.activityCount);
        return [
          { value: actions, label: plural(actions, "action") },
          { value: rows.length, label: plural(rows.length, "employee") },
        ];
      }}
      columns={(rows, open) => {
        const most = Math.max(...rows.map((row) => row.activityCount));
        return [
          nameColumn("Employee", (row) => row.userName, open),
          meterColumn("activity", "Actions", (row) => row.activityCount, String, (row) => percent(row.activityCount, most)),
          numberColumn("timers", "Timer events", (row) => row.timerEvents),
          numberColumn("status", "Status changes", (row) => row.statusChanges),
          numberColumn("comments", "Comments", (row) => row.comments),
          numberColumn("other", "Other", others),
        ];
      }}
      rowId={(row) => row.userId}
      sort={[{ id: "activity", desc: true }]}
      detail={(row, scope) => <MemberDetail userId={row.userId} userName={row.userName} scope={scope} />}
      empty={{ title: "No activity in this period" }}
      note="Counts changes made on tasks. It says how often someone updated the system, not how much work they did."
    />
  );
}
