import { fetchLoggedVsEstimated, type LoggedVsEstimatedEntry } from "./api";
import { TaskDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { hoursText, meterColumn, nameColumn, numberColumn, percent, taskStatusColumn, textColumn, total } from "./reportParts";

const isOver = (row: LoggedVsEstimatedEntry) => row.estimatedHours > 0 && row.loggedHours > row.estimatedHours;
const used = (row: LoggedVsEstimatedEntry) => percent(row.loggedHours, row.estimatedHours);

export default function LoggedVsEstimatedReport() {
  return (
    <ReportPage<LoggedVsEstimatedEntry>
      id="logged-vs-estimated"
      period="year"
      byProject
      load={fetchLoggedVsEstimated}
      stats={(rows) => {
        const over = rows.filter(isOver).length;
        return [
          { value: hoursText(total(rows, (row) => row.loggedHours)), label: "logged" },
          { value: hoursText(total(rows, (row) => row.estimatedHours)), label: "estimated" },
          { value: over, label: "over the estimate", alert: over > 0 },
        ];
      }}
      columns={(_rows, open) => [
        nameColumn("Task", (row) => row.title, open, (row) => `#${row.taskId}`),
        textColumn("project", "Project", (row) => row.projectName),
        taskStatusColumn(),
        numberColumn("estimated", "Estimated", (row) => row.estimatedHours, (value) => (value > 0 ? hoursText(value) : "–")),
        numberColumn("logged", "Logged", (row) => row.loggedHours, hoursText),
        {
          ...meterColumn<LoggedVsEstimatedEntry>("used", "Used", used, (value, row) => (row.estimatedHours > 0 ? `${value}%` : "–"), used, (row) => (isOver(row) ? "bg-destructive" : undefined)),
          meta: { className: "w-[20%] min-w-40 pl-8" },
        },
      ]}
      rowId={(row) => row.taskId}
      sort={[{ id: "used", desc: true }]}
      minWidth={940}
      detail={(row) => <TaskDetail taskId={row.taskId} title={row.title} projectName={row.projectName} />}
      empty={{ title: "No tasks with an estimate or logged time" }}
      note="Logged hours are for the chosen period only. For a task that started earlier, choose a longer period to compare it with its full estimate."
    />
  );
}
