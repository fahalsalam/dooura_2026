import { useCurrency } from "@/lib/currency";
import { fetchLaborCost, type LaborCostEntry } from "./api";
import { MemberDetail } from "./ReportDetails";
import { ReportPage } from "./ReportPage";
import { hoursText, meterColumn, nameColumn, numberColumn, percent, plural, total } from "./reportParts";

export default function LaborCostReport() {
  const { format } = useCurrency();
  const money = (value: number) => format(value, { decimals: 2 });
  return (
    <ReportPage<LaborCostEntry>
      id="labor-cost"
      period="year"
      byProject
      load={fetchLaborCost}
      stats={(rows) => {
        const noRate = rows.filter((row) => row.hourlyRate <= 0).length;
        return [
          { value: money(total(rows, (row) => row.laborCost)), label: "labor cost" },
          { value: hoursText(total(rows, (row) => row.loggedHours)), label: "logged" },
          { value: rows.length, label: plural(rows.length, "employee") },
          ...(noRate ? [{ value: noRate, label: "without an hourly rate", alert: true }] : []),
        ];
      }}
      columns={(rows, open) => {
        const most = Math.max(...rows.map((row) => row.laborCost));
        return [
          nameColumn("Employee", (row) => row.userName, open),
          numberColumn("rate", "Hourly rate", (row) => row.hourlyRate, (value) => (value > 0 ? money(value) : <span className="text-destructive">Not set</span>)),
          numberColumn("hours", "Logged", (row) => row.loggedHours, hoursText),
          { ...meterColumn<LaborCostEntry>("cost", "Cost", (row) => row.laborCost, money, (row) => percent(row.laborCost, most)), meta: { className: "w-[30%] min-w-52 pl-8" } },
        ];
      }}
      rowId={(row) => row.userId}
      sort={[{ id: "cost", desc: true }]}
      detail={(row, scope) => <MemberDetail userId={row.userId} userName={row.userName} scope={scope} />}
      empty={{ title: "No time logged in this period" }}
      note="Cost is logged hours multiplied by the hourly rate on the employee's profile. A rate change also changes the cost of past hours."
    />
  );
}
