import { isClosedStatus, normalizeTaskStatus } from "@/lib/taskStatus";
import { fetchOverdueTasks, type OverdueTaskEntry } from "./api";
import { TaskDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { dateColumn, nameColumn, numberColumn, plural, priorityColumn, taskStatusColumn, textColumn } from "./reportParts";

const isUnassigned = (row: OverdueTaskEntry) => row.assigneeName.toLowerCase() === "unassigned";

export default function OverdueTasksReport() {
  return (
    <ReportPage<OverdueTaskEntry>
      id="overdue-tasks"
      byProject
      // The server only leaves out completed tasks; cancelled ones are not late either.
      load={async ({ projectId }) => (await fetchOverdueTasks(projectId)).filter((row) => !isClosedStatus(normalizeTaskStatus(row.status)))}
      stats={(rows) => {
        const worst = Math.max(...rows.map((row) => row.daysOverdue));
        return [
          { value: rows.length, label: `overdue ${plural(rows.length, "task")}`, alert: true },
          { value: worst, label: `${plural(worst, "day")} for the oldest` },
          { value: rows.filter(isUnassigned).length, label: "unassigned" },
        ];
      }}
      columns={(_rows, open) => [
        nameColumn("Task", (row) => row.title, open, (row) => `#${row.taskId}`),
        textColumn("project", "Project", (row) => row.projectName),
        textColumn("assignee", "Assignee", (row) => row.assigneeName),
        taskStatusColumn(),
        priorityColumn(),
        dateColumn("due", "Due", (row) => row.dueDate),
        numberColumn("days", "Overdue", (row) => row.daysOverdue, (value) => <span className="text-destructive">{value} {plural(value, "day")}</span>),
      ]}
      rowId={(row) => row.taskId}
      sort={[{ id: "days", desc: true }]}
      minWidth={980}
      detail={(row) => <TaskDetail taskId={row.taskId} title={row.title} projectName={row.projectName} />}
      empty={{ title: "No overdue tasks", description: "Every open task is on time or has no due date." }}
      note={(rows) => rows.length > 0 && "For a task with several assignees, the first one is shown."}
    />
  );
}
