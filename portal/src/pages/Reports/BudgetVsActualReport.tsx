import { useCurrency } from "@/lib/currency";
import { fetchBudgetVsActual, type BudgetVsActualEntry } from "./api";
import { ProjectDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { meterColumn, nameColumn, numberColumn, percent, textColumn, total } from "./reportParts";

const isOver = (row: BudgetVsActualEntry) => row.estimatedCost > 0 && row.actualCost > row.estimatedCost;
const used = (row: BudgetVsActualEntry) => percent(row.actualCost, row.estimatedCost);

export default function BudgetVsActualReport() {
  const { format } = useCurrency();
  const money = (value: number) => format(value, { decimals: 2 });
  return (
    <ReportPage<BudgetVsActualEntry>
      id="budget-vs-actual"
      byProject
      load={({ projectId }) => fetchBudgetVsActual(projectId)}
      stats={(rows) => {
        const over = rows.filter(isOver).length;
        return [
          { value: money(total(rows, (row) => row.estimatedCost)), label: "budget" },
          { value: money(total(rows, (row) => row.actualCost)), label: "actual cost" },
          { value: over, label: "over budget", alert: over > 0 },
        ];
      }}
      columns={(_rows, open) => [
        nameColumn("Project", (row) => row.projectName, open),
        textColumn("client", "Client", (row) => row.clientName),
        numberColumn("budget", "Budget", (row) => row.estimatedCost, (value) => (value > 0 ? money(value) : <span className="text-muted-foreground">Not set</span>)),
        numberColumn("actual", "Actual", (row) => row.actualCost, (value, row) => <span className={isOver(row) ? "text-destructive" : undefined}>{money(value)}</span>),
        {
          ...meterColumn<BudgetVsActualEntry>("used", "Used", used, (value, row) => (row.estimatedCost > 0 ? `${value}%` : "–"), used, (row) => (isOver(row) ? "bg-destructive" : undefined)),
          meta: { className: "w-[24%] min-w-44 pl-8" },
        },
      ]}
      rowId={(row) => row.projectId}
      sort={[{ id: "used", desc: true }]}
      detail={(row) => <ProjectDetail projectId={row.projectId} projectName={row.projectName} />}
      empty={{ title: "No projects yet" }}
      note="Actual cost is all hours logged on the project so far, multiplied by each hourly rate. The budget is the project's estimated cost."
    />
  );
}
