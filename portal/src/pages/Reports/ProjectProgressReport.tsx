import { fetchProjectProgress, type ProjectProgressEntry } from "./api";
import { ProjectDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { hoursText, meterColumn, nameColumn, numberColumn, percent, plural, projectStatusColumn, total } from "./reportParts";

export default function ProjectProgressReport() {
  return (
    <ReportPage<ProjectProgressEntry>
      id="project-progress"
      byProject
      load={({ projectId }) => fetchProjectProgress(projectId)}
      stats={(rows) => {
        const done = total(rows, (row) => row.completedCount);
        const all = total(rows, (row) => row.taskCount);
        return [
          { value: `${percent(done, all)}%`, label: `of tasks completed, ${done} of ${all}` },
          { value: rows.length, label: plural(rows.length, "project") },
          { value: hoursText(total(rows, (row) => row.loggedHours)), label: "logged" },
        ];
      }}
      columns={(_rows, open) => [
        nameColumn("Project", (row) => row.projectName, open),
        meterColumn("progress", "Progress", (row) => row.progress, (value) => `${value}%`, (row) => row.progress),
        numberColumn("tasks", "Tasks", (row) => row.taskCount, (value, row) => `${row.completedCount} of ${value}`),
        numberColumn("logged", "Logged", (row) => row.loggedHours, (value, row) => (
          <span className={row.estimatedHours > 0 && value > row.estimatedHours ? "text-destructive" : undefined}>{hoursText(value)}</span>
        )),
        numberColumn("estimated", "Estimated", (row) => row.estimatedHours, (value) => (value > 0 ? hoursText(value) : "–")),
        { ...projectStatusColumn<ProjectProgressEntry>(), meta: { className: "pl-8" } },
      ]}
      rowId={(row) => row.projectId}
      sort={[{ id: "progress", desc: true }]}
      minWidth={900}
      detail={(row) => <ProjectDetail projectId={row.projectId} projectName={row.projectName} />}
      empty={{ title: "No projects yet" }}
      note="Estimated hours are the sum of the task estimates. Logged hours above the estimate are shown in red."
    />
  );
}
