import { toProjectStatus } from "@/lib/projectStatus";
import { fetchProjectStatus, type ProjectStatusEntry } from "./api";
import { ProjectDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { dateColumn, meterColumn, nameColumn, plural, priorityColumn, projectStatusColumn, textColumn } from "./reportParts";

export default function ProjectStatusReport() {
  return (
    <ReportPage<ProjectStatusEntry>
      id="project-status"
      byProject
      load={({ projectId }) => fetchProjectStatus(projectId)}
      stats={(rows) => {
        const count = (status: string) => rows.filter((row) => toProjectStatus(row.status) === status).length;
        return [
          { value: rows.length, label: plural(rows.length, "project") },
          { value: count("active"), label: "in progress" },
          { value: count("on-hold"), label: "on hold" },
          { value: count("completed"), label: "completed" },
        ];
      }}
      columns={(_rows, open) => [
        nameColumn("Project", (row) => row.projectName, open),
        projectStatusColumn(),
        meterColumn("progress", "Tasks completed", (row) => row.progress, (_value, row) => (row.taskCount ? `${row.completedCount} of ${row.taskCount}` : "No tasks"), (row) => row.progress),
        priorityColumn(),
        textColumn("client", "Client", (row) => row.clientName),
        dateColumn("end", "Due", (row) => row.endDate),
      ]}
      rowId={(row) => row.projectId}
      sort={[{ id: "status", desc: false }, { id: "end", desc: false }]}
      minWidth={940}
      detail={(row) => <ProjectDetail projectId={row.projectId} projectName={row.projectName} />}
      empty={{ title: "No projects yet" }}
    />
  );
}
