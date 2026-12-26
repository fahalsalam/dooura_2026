import { useState, type ReactNode } from "react";
import { useQuery } from "react-query";
import { useNavigate } from "react-router-dom";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, useTableDensity } from "@/components/page/DataTable";
import { Message, Page, PageHeader, errorText } from "@/components/page/Page";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { REPORTS } from "@/constants/reportsCatalog";
import { REPORT_PERIODS, periodRange, type ReportPeriod } from "@/lib/reportPeriods";
import { cn } from "@/lib/utils";
import { canViewReport } from "@/store/auth-permissions";
import { selectAuthUser } from "@/store/authSlice";
import { useAppSelector } from "@/store/hooks";
import { fetchReportProjects } from "./api";

export interface ReportScope {
  fromDate: string;
  toDate: string;
  projectId: number | null;
}

export interface ReportStat {
  /** Reads on from the value: "12" "sessions". */
  label: string;
  value: ReactNode;
  alert?: boolean;
}

interface ReportPageProps<T> {
  /** Id in the report catalog; the title, description and access come from there. */
  id: string;
  load: (scope: ReportScope) => Promise<T[]>;
  /** Period shown first. Leave out for reports about the present. */
  period?: ReportPeriod;
  byProject?: boolean;
  /** Extra filters, with the values that must reload the data. */
  filters?: ReactNode;
  filterKey?: Array<string | number>;
  stats: (rows: T[]) => ReportStat[];
  columns?: (rows: T[], open: (row: T) => void) => ColumnDef<T>[];
  rowId?: (row: T) => string | number;
  sort?: SortingState;
  minWidth?: number;
  /** Replaces the table. */
  body?: (rows: T[], scope: ReportScope) => ReactNode;
  /** Side panel for a row. Without it rows do not open. */
  detail?: (row: T, scope: ReportScope) => ReactNode;
  empty: { title: string; description?: string };
  note?: ReactNode | ((rows: T[]) => ReactNode);
}

/** Every report: header, filters kept in the address, summary line, table and side panel. */
export function ReportPage<T>({
  id,
  load,
  period: defaultPeriod,
  byProject,
  filters,
  filterKey = [],
  stats,
  columns,
  rowId = () => "",
  sort,
  minWidth,
  body,
  detail,
  empty,
  note,
}: ReportPageProps<T>) {
  const navigate = useNavigate();
  const user = useAppSelector(selectAuthUser);
  const density = useTableDensity();
  const [params, setFilters] = useUrlFilters();
  const [openRow, setOpenRow] = useState<T | null>(null);
  // Kept while the panel slides out.
  const [shownRow, setShownRow] = useState<T | null>(null);
  const report = REPORTS.find((item) => item.id === id)!;
  const allowed = canViewReport(user, id, user?.roleContext ?? null);

  const periodParam = params.get("period");
  const custom = !!defaultPeriod && periodParam === "custom";
  const period = REPORT_PERIODS.find((item) => item.key === periodParam)?.key ?? defaultPeriod ?? "month";
  const named = periodRange(period);
  const fromDate = custom ? params.get("from") ?? "" : named.fromDate;
  const toDate = custom ? params.get("to") ?? "" : named.toDate;
  const projectId = byProject ? Number(params.get("project")) || null : null;
  const scope: ReportScope = { fromDate, toDate, projectId };
  // A cleared date input is an empty string; wait for a complete range.
  const complete = !defaultPeriod || (!!fromDate && !!toDate && fromDate <= toDate);

  const query = useQuery<T[], Error>(
    ["report", id, user?.userId, defaultPeriod ? [fromDate, toDate] : null, projectId, ...filterKey],
    () => load(scope),
    { enabled: allowed && complete, keepPreviousData: true, staleTime: 30 * 1000 }
  );
  const projects = useQuery(["report", "projects"], fetchReportProjects, { enabled: allowed && !!byProject, staleTime: 5 * 60 * 1000 });
  const rows = query.data ?? [];

  const open = (row: T) => {
    setOpenRow(row);
    setShownRow(row);
  };
  const noteText = typeof note === "function" ? note(rows) : note;

  const backLink = (
    <Button variant="link" className="h-auto self-start p-0 text-sm font-normal text-muted-foreground" onClick={() => navigate("/app/reports")}>
      All reports
    </Button>
  );

  if (!allowed) {
    return (
      <Page>
        {backLink}
        <PageHeader title={report.title} />
        <div className="rounded-lg border bg-card">
          <Message title="You don't have access to this report" description="Ask a company admin to change your role." />
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <div className="flex flex-col gap-1">
        {backLink}
        <PageHeader
          title={report.title}
          description={report.description}
          actions={
            <Button variant="outline" className="shadow-none" disabled={query.isFetching || !complete} onClick={() => void query.refetch()}>
              <RefreshCw className={cn(query.isFetching && "animate-spin motion-reduce:animate-none")} />
              Refresh
            </Button>
          }
        />
      </div>

      <div className="flex min-h-9 flex-wrap items-center gap-2">
        {defaultPeriod && (
          <Select
            value={custom ? "custom" : period}
            onValueChange={(value) =>
              setFilters({
                period: value === defaultPeriod ? null : value,
                from: value === "custom" ? fromDate : null,
                to: value === "custom" ? toDate : null,
              })
            }
          >
            <SelectTrigger className="w-full shadow-none sm:w-40" aria-label="Period"><SelectValue /></SelectTrigger>
            <SelectContent>
              {REPORT_PERIODS.map((item) => <SelectItem key={item.key} value={item.key}>{item.label}</SelectItem>)}
              <SelectItem value="custom">Choose dates</SelectItem>
            </SelectContent>
          </Select>
        )}
        {custom && (
          <>
            <Input type="date" aria-label="From" value={fromDate} max={toDate || undefined} onChange={(event) => setFilters({ from: event.target.value })} className="w-40 shadow-none" />
            <Input type="date" aria-label="To" value={toDate} min={fromDate || undefined} onChange={(event) => setFilters({ to: event.target.value })} className="w-40 shadow-none" />
          </>
        )}
        {byProject && (
          <Select value={projectId ? String(projectId) : "all"} onValueChange={(value) => setFilters({ project: value === "all" ? null : value })}>
            <SelectTrigger className="w-full shadow-none sm:w-52" aria-label="Project"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              {/* keep the choice visible until the list has loaded */}
              {projectId && !projects.data?.some((item) => item.projectId === projectId) && <SelectItem value={String(projectId)}>Project {projectId}</SelectItem>}
              {projects.data?.map((item) => <SelectItem key={item.projectId} value={String(item.projectId)}>{item.projectName}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {filters}
        {columns && !body && (
          <Button variant="outline" className="ml-auto hidden shadow-none sm:inline-flex" onClick={density.toggle}>{density.label}</Button>
        )}
      </div>

      {!complete ? (
        <div className="rounded-lg border bg-card"><Message title="Choose a start and an end date" /></div>
      ) : query.error ? (
        <div className="rounded-lg border bg-card">
          <Message title="The report could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        </div>
      ) : query.isLoading ? (
        <>
          <Skeleton className="h-[62px] w-full rounded-lg" />
          <Skeleton className="h-80 w-full rounded-lg" />
        </>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border bg-card">
          <Message {...empty} action={projectId ? { label: "Show all projects", onClick: () => setFilters({ project: null }) } : undefined} />
        </div>
      ) : (
        <>
          <dl className="flex flex-wrap items-baseline gap-x-8 gap-y-2 rounded-lg border bg-card px-[18px] py-4 text-sm">
            {stats(rows).map((stat) => (
              <div key={stat.label} className="flex flex-row-reverse items-baseline gap-1.5">
                <dt className="text-muted-foreground">{stat.label}</dt>
                <dd className={cn("text-xl font-semibold tabular-nums", stat.alert && "text-destructive")}>{stat.value}</dd>
              </div>
            ))}
          </dl>
          {body
            ? body(rows, scope)
            : columns && (
                <DataTable
                  label={report.title}
                  columns={columns(rows, open)}
                  data={rows}
                  getRowId={(row) => String(rowId(row))}
                  initialSorting={sort}
                  onRowClick={detail ? open : undefined}
                  activeId={openRow ? String(rowId(openRow)) : null}
                  compact={density.compact}
                  minWidth={minWidth}
                />
              )}
          {noteText && <p className="max-w-[80ch] text-sm text-muted-foreground">{noteText}</p>}
        </>
      )}

      {detail && (
        <Sheet open={!!openRow} onOpenChange={(value) => !value && setOpenRow(null)}>
          <SheetContent className="inset-y-0 bottom-0 right-0 top-0 w-full overflow-y-auto p-0 sm:max-w-[440px]">
            {shownRow && detail(shownRow, scope)}
          </SheetContent>
        </Sheet>
      )}
    </Page>
  );
}
