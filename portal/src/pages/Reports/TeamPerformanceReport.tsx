import { fetchTeamPerformance, type TeamPerformanceEntry } from "./api";
import { ReportPage } from "./ReportPage";
import { hoursText, meterColumn, nameColumn, numberColumn, plural, total } from "./reportParts";

export default function TeamPerformanceReport() {
  return (
    <ReportPage<TeamPerformanceEntry>
      id="team-performance"
      period="month"
      load={fetchTeamPerformance}
      stats={(rows) => [
        { value: rows.length, label: plural(rows.length, "team") },
        { value: hoursText(total(rows, (row) => row.loggedHours)), label: "logged" },
      ]}
      columns={() => [
        nameColumn("Team", (row) => row.teamName),
        meterColumn("completed", "Tasks completed", (row) => row.completedTasks, (value, row) => `${value} of ${row.assignedTasks}`, (row) => row.completionPct, () => "bg-success"),
        numberColumn("logged", "Logged", (row) => row.loggedHours, hoursText),
        numberColumn("activity", "Actions", (row) => row.activityCount),
        numberColumn("members", "Members", (row) => row.memberCount),
      ]}
      rowId={(row) => row.teamId}
      sort={[{ id: "logged", desc: true }]}
      empty={{ title: "No teams with members yet", description: "Create a team and add people to it to see this report." }}
      note="Hours and actions are for the chosen period. Task counts are for all tasks so far. Someone in two teams counts in both."
    />
  );
}
