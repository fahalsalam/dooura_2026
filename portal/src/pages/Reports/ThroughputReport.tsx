import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { LegendItem, Panel } from "@/components/page/Page";
import { bucketsFor } from "@/lib/reportPeriods";
import { fetchThroughput, type ThroughputEntry } from "./api";
import { ReportPage, type ReportScope } from "./ReportPage";
import { total } from "./reportParts";

const chartConfig = {
  created: { label: "Created", color: "var(--neutral-mark)" },
  completed: { label: "Completed", color: "var(--brand)" },
} satisfies ChartConfig;

export default function ThroughputReport() {
  return (
    <ReportPage<ThroughputEntry>
      id="throughput"
      period="year"
      byProject
      // Days with other task activity come back as zeros.
      load={async (scope) => (await fetchThroughput(scope)).filter((row) => row.created || row.completed)}
      stats={(rows) => {
        const created = total(rows, (row) => row.created);
        const completed = total(rows, (row) => row.completed);
        const change = created - completed;
        return [
          { value: created, label: "created" },
          { value: completed, label: "completed" },
          { value: Math.abs(change), label: change > 0 ? "more created than completed" : change < 0 ? "more completed than created" : "difference" },
        ];
      }}
      body={(rows, scope) => <Throughput rows={rows} scope={scope} />}
      empty={{ title: "No tasks created or completed in this period" }}
      note="A task that was reopened and completed again counts twice."
    />
  );
}

function Throughput({ rows, scope: { fromDate, toDate } }: { rows: ThroughputEntry[]; scope: ReportScope }) {
  const { unit, points } = useMemo(() => {
    const buckets = bucketsFor(fromDate, toDate);
    const sums = new Map(buckets.list.map(({ key, label }) => [key, { key, label, created: 0, completed: 0 }]));
    for (const row of rows) {
      const sum = sums.get(buckets.keyOf(row.day));
      if (!sum) continue;
      sum.created += row.created;
      sum.completed += row.completed;
    }
    return { unit: buckets.unit, points: Array.from(sums.values()) };
  }, [rows, fromDate, toDate]);
  const title = `Tasks per ${unit}`;

  return (
    <Panel
      title={title}
      aside={
        <span className="flex gap-4">
          <LegendItem className="bg-neutral-mark">Created</LegendItem>
          <LegendItem className="bg-brand">Completed</LegendItem>
        </span>
      }
    >
      <div className="px-[18px] pb-4">
        <ChartContainer config={chartConfig} className="aspect-auto h-[280px] w-full">
          <BarChart accessibilityLayer data={points} barGap={2} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent labelFormatter={(label) => (unit === "week" ? `Week of ${label}` : label)} />} />
            <Bar dataKey="created" fill="var(--color-created)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            <Bar dataKey="completed" fill="var(--color-completed)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ChartContainer>
        {/* The chart's numbers for screen readers. */}
        <table className="sr-only">
          <caption>{title}</caption>
          <thead><tr><th>Start</th><th>Created</th><th>Completed</th></tr></thead>
          <tbody>
            {points.filter((point) => point.created || point.completed).map((point) => (
              <tr key={point.key}><td>{point.label}</td><td>{point.created}</td><td>{point.completed}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
