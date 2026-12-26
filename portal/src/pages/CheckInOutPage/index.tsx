import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { useNavigate } from "react-router-dom";
import { format, startOfMonth } from "date-fns";
import { Activity, CheckCircle2, RefreshCw, Search, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/PageHeader";
import { fetchAttendance } from "@/pages/Reports/api";
import type { AttendanceStatusFilter } from "./types";
import { filterAttendanceRows, isWorking } from "./utils";
import AttendanceTable from "./components/AttendanceTable";
import EmptyState from "./components/EmptyState";
import AttendanceSkeleton from "./components/AttendanceSkeleton";
import Pagination from "@/renderer/features/project-management/pages/components/Pagination";

const PAGE_SIZE = 12;
const iso = (d: Date) => format(d, "yyyy-MM-dd");

export default function CheckInOutPage() {
  const navigate = useNavigate();
  const [from, setFrom] = useState(() => iso(startOfMonth(new Date())));
  const [to, setTo] = useState(() => iso(new Date()));
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<AttendanceStatusFilter>("all");
  const [page, setPage] = useState(1);

  const query = useQuery(
    ["attendance-records", from, to],
    () => fetchAttendance({ fromDate: from, toDate: to }),
    { keepPreviousData: true, staleTime: 15_000, retry: 1 }
  );
  const rows = query.data ?? [];

  const stats = useMemo(
    () => ({
      total: rows.length,
      working: rows.filter(isWorking).length,
      checkedOut: rows.filter((r) => !isWorking(r)).length,
    }),
    [rows]
  );

  const filtered = useMemo(() => filterAttendanceRows(rows, search, tab), [rows, search, tab]);

  // Keep the page in range as filters/data change.
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  useEffect(() => {
    setPage(1);
  }, [search, tab, from, to]);
  const current = Math.min(page, totalPages);
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const tabs: { id: AttendanceStatusFilter; label: string; count: number; icon: typeof Users }[] = [
    { id: "all", label: "All", count: stats.total, icon: Users },
    { id: "working", label: "Working now", count: stats.working, icon: Activity },
    { id: "checked-out", label: "Checked out", count: stats.checkedOut, icon: CheckCircle2 },
  ];

  if (query.isLoading) return <AttendanceSkeleton />;

  const hasFilters = search !== "" || tab !== "all";

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background text-foreground">
      <PageHeader
        title="Attendance"
        description="Check-in and check-out records"
        actions={
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={from}
              max={to}
              onChange={(e) => setFrom(e.target.value)}
              className="h-9 w-[150px] text-xs"
              aria-label="From date"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="date"
              value={to}
              min={from}
              max={iso(new Date())}
              onChange={(e) => setTo(e.target.value)}
              className="h-9 w-[150px] text-xs"
              aria-label="To date"
            />
            <Button
              onClick={() => query.refetch()}
              variant="outline"
              disabled={query.isFetching}
              className="h-9 gap-2 text-xs"
            >
              <RefreshCw className={cn("h-4 w-4", query.isFetching && "animate-spin")} /> Refresh
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-3 px-6 pb-2 pt-1 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex min-w-fit items-center gap-2 whitespace-nowrap border-b-2 px-2 pb-2 text-xs font-medium transition-colors",
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <t.icon className="h-3.5 w-3.5" />
                {t.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[11px] tabular-nums",
                    active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                  )}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative shrink-0">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name"
            className="h-9 w-full pl-9 md:w-[250px]"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="flex-1 overflow-hidden p-5">
        {query.isError ? (
          <Card className="flex h-full items-center justify-center">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Couldn’t load attendance records. Try refreshing.
            </CardContent>
          </Card>
        ) : filtered.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState hasFilters={hasFilters} onRefresh={() => query.refetch()} />
          </div>
        ) : (
          <Card className="flex h-full flex-col overflow-hidden">
            <CardContent className="flex-1 overflow-hidden p-0">
              <AttendanceTable
                rows={pageRows}
                onOpen={(row) => {
                  if (row.userId > 0) navigate(`/app/employees/${row.userId}`);
                }}
              />
            </CardContent>
          </Card>
        )}
      </div>

      <div className="bg-background px-4">
        <Pagination currentPage={current} totalPages={totalPages} onPageChange={setPage} />
      </div>
    </div>
  );
}
