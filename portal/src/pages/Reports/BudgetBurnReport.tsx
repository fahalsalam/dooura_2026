import { useCurrency } from "@/lib/currency";
import { fetchBudgetBurn, type BudgetBurnEntry } from "./api";
import { ProjectDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { meterColumn, nameColumn, numberColumn, textColumn, total } from "./reportParts";

// Compare the amounts, not the rounded percentage: 99.6% is not over budget.
const isOver = (row: BudgetBurnEntry) => row.spent > row.budget;
const isClose = (row: BudgetBurnEntry) => !isOver(row) && row.spent >= row.budget * 0.75;

export default function BudgetBurnReport() {
  const { format } = useCurrency();
  const money = (value: number) => format(value, { decimals: 0 });
  return (
    <ReportPage<BudgetBurnEntry>
      id="budget-burn"
      byProject
      load={({ projectId }) => fetchBudgetBurn(projectId)}
      stats={(rows) => {
        const over = rows.filter(isOver).length;
        return [
          { value: money(total(rows, (row) => row.spent)), label: `spent of ${money(total(rows, (row) => row.budget))}` },
          { value: over, label: "over budget", alert: over > 0 },
          { value: rows.filter(isClose).length, label: "above 75%" },
        ];
      }}
      columns={(_rows, open) => [
        nameColumn("Project", (row) => row.projectName, open),
        textColumn("client", "Client", (row) => row.clientName),
        meterColumn("burn", "Spent", (row) => row.burnPct, (value) => `${value}%`, (row) => row.burnPct, (row) => (isOver(row) ? "bg-destructive" : isClose(row) ? "bg-warning" : undefined)),
        numberColumn("spent", "Amount", (row) => row.spent, money),
        numberColumn("budget", "Budget", (row) => row.budget, money),
        numberColumn("left", "Left", (row) => row.remaining, (value) => (value < 0 ? <span className="text-destructive">{money(-value)} over</span> : money(value))),
      ]}
      rowId={(row) => row.projectId}
      sort={[{ id: "burn", desc: true }]}
      minWidth={900}
      detail={(row) => <ProjectDetail projectId={row.projectId} projectName={row.projectName} />}
      empty={{ title: "No projects with a budget", description: "Set an estimated cost on a project to see it here." }}
      note="Spent is all hours logged on the project so far, multiplied by each hourly rate. Projects without an estimated cost are left out."
    />
  );
}
