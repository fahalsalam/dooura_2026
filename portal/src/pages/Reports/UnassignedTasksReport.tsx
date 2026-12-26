import { isClosedStatus, normalizeTaskStatus } from "@/lib/taskStatus";
import { fetchUnassignedTasks, type UnassignedTaskEntry } from "./api";
import { TaskDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { dateColumn, nameColumn, plural, priorityColumn, taskStatusColumn, textColumn } from "./reportParts";

export default function UnassignedTasksReport() {
  return (
    <ReportPage<UnassignedTaskEntry>
      id="unassigned-tasks"
      byProject
      load={({ projectId }) => fetchUnassignedTasks(projectId)}
      stats={(rows) => {
        const open = rows.filter((row) => !isClosedStatus(normalizeTaskStatus(row.status))).length;
        return [
          { value: rows.length, label: `unassigned ${plural(rows.length, "task")}` },
          { value: open, label: "still open", alert: open > 0 },
        ];
      }}
      columns={(_rows, open) => [
        nameColumn("Task", (row) => row.title, open, (row) => `#${row.taskId}`),
        textColumn("project", "Project", (row) => row.projectName, "max-w-0 w-[22%] truncate"),
        taskStatusColumn(),
        priorityColumn(),
        dateColumn("due", "Due", (row) => row.dueDate),
      ]}
      rowId={(row) => row.taskId}
      sort={[{ id: "status", desc: false }, { id: "due", desc: false }]}
      detail={(row) => <TaskDetail taskId={row.taskId} title={row.title} projectName={row.projectName} />}
      empty={{ title: "Every task has an assignee" }}
    />
  );
}
