import { Dot } from "@/components/page/Page";
import { fetchDeadlineAdherence, type DeadlineEntry } from "./api";
import { TaskDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { dateColumn, nameColumn, percent, plural, textColumn } from "./reportParts";

function result(row: DeadlineEntry): { rank: number; label: string; dot: string } {
  if (row.onTime == null) return { rank: -1, label: "No due date", dot: "bg-border" };
  if (row.onTime) return { rank: 0, label: "On time", dot: "bg-success" };
  const days = Math.max(1, row.daysDiff ?? 1);
  return { rank: days, label: `${days} ${plural(days, "day")} late`, dot: "bg-destructive" };
}

export default function DeadlineAdherenceReport() {
  return (
    <ReportPage<DeadlineEntry>
      id="deadline-adherence"
      period="year"
      byProject
      load={fetchDeadlineAdherence}
      stats={(rows) => {
        const dated = rows.filter((row) => row.onTime != null).length;
        const onTime = rows.filter((row) => row.onTime).length;
        return [
          { value: dated ? `${percent(onTime, dated)}%` : "–", label: `on time, ${onTime} of ${dated} with a due date` },
          { value: dated - onTime, label: "late", alert: dated > onTime },
        ];
      }}
      columns={(_rows, open) => [
        nameColumn("Task", (row) => row.title, open, (row) => `#${row.taskId}`),
        textColumn("project", "Project", (row) => row.projectName, "max-w-0 w-[22%] truncate"),
        dateColumn("due", "Due", (row) => row.dueDate),
        dateColumn("completed", "Completed", (row) => row.completedAt),
        {
          id: "result",
          accessorFn: (row) => result(row).rank,
          header: "Result",
          cell: ({ row }) => {
            const { label, dot } = result(row.original);
            return <span className="flex items-center gap-2 whitespace-nowrap"><Dot className={dot} />{label}</span>;
          },
        },
      ]}
      rowId={(row) => row.taskId}
      sort={[{ id: "completed", desc: true }]}
      detail={(row) => <TaskDetail taskId={row.taskId} title={row.title} projectName={row.projectName} />}
      empty={{ title: "No tasks completed in this period" }}
    />
  );
}
