import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "react-query";
import { formatDistanceToNow, isValid } from "date-fns";
import { ArrowLeft, ArrowRight, Clock3, RefreshCw, UserCheck, Users } from "lucide-react";
import { fetchPresence, type PresenceEntry } from "@/pages/Reports/api";
import {
  AvatarCircle,
  EmptyState,
  KPICard,
  Panel,
  SectionHeader,
  StatusBadge,
} from "./DashboardShared";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const letters = parts.length === 1 ? parts[0].slice(0, 2) : `${parts[0][0]}${parts[parts.length - 1][0]}`;
  return letters.toUpperCase();
}

function sinceLabel(value: string | null): string {
  if (!value) return "Timer running";
  const date = new Date(value);
  if (!isValid(date)) return "Timer running";
  return `Since ${formatDistanceToNow(date, { addSuffix: false })} ago`;
}

export default function WorkingNowPage() {
  const navigate = useNavigate();
  const query = useQuery<PresenceEntry[], Error>(["company-overview", "working-now"], () => fetchPresence(), {
    staleTime: 15_000,
    refetchInterval: 20_000,
    retry: 1,
  });

  const rows = query.data ?? [];
  const people = useMemo(
    () => rows.filter((person) => person.hasActiveSession).sort((a, b) => a.userName.localeCompare(b.userName)),
    [rows]
  );
  const online = rows.filter((person) => person.isLogin || person.hasActiveSession).length;
  const loading = query.isLoading;
  const value = (n: number) => (loading ? "" : String(n));

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background text-foreground">
      <div className="min-h-0 flex-1 overflow-y-auto bg-gradient-to-b from-muted/40 to-muted/10 px-4 pb-5 pt-4 sm:px-6 lg:px-8 lg:pb-6">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5">
          <button
            type="button"
            onClick={() => navigate("/app/admin?view=company")}
            className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-border/60 bg-card px-3 py-1.5 text-[12px] font-semibold text-foreground shadow-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to company overview
          </button>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <KPICard
              surface="dark"
              accent="emerald"
              icon={<Clock3 />}
              label="Working now"
              value={value(people.length)}
              subtext="timer running"
            >
              {loading ? <div className="h-7 w-16 animate-pulse rounded bg-white/15" /> : null}
            </KPICard>
            <KPICard
              surface="dark"
              accent="indigo"
              icon={<UserCheck />}
              label="Online"
              value={value(online)}
              subtext="checked in or working"
            >
              {loading ? <div className="h-7 w-16 animate-pulse rounded bg-white/15" /> : null}
            </KPICard>
            <KPICard
              surface="dark"
              accent="violet"
              icon={<Users />}
              label="People"
              value={value(rows.length)}
              subtext="in the company"
              className="col-span-2 md:col-span-1"
            >
              {loading ? <div className="h-7 w-16 animate-pulse rounded bg-white/15" /> : null}
            </KPICard>
          </div>

          <Panel className="p-0">
            <SectionHeader
              flush
              icon={<Clock3 className="h-4 w-4" />}
              title="Working now"
              description="People checked in with a task timer running"
              count={query.isSuccess ? people.length : undefined}
              actions={
                <button
                  type="button"
                  onClick={() => query.refetch()}
                  disabled={query.isFetching}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-card px-3 py-1.5 text-[12px] font-semibold text-foreground shadow-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${query.isFetching ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              }
            />

            {loading ? (
              <div className="p-4">
                <EmptyState label="Loading people working now…" loading className="h-[260px]" />
              </div>
            ) : query.isError ? (
              <div className="p-4">
                <EmptyState label="Couldn’t load who is working right now." className="h-[260px]" />
              </div>
            ) : people.length === 0 ? (
              <div className="p-4">
                <EmptyState label="Nobody is working right now." className="h-[260px]" />
              </div>
            ) : (
              <ul className="divide-y divide-border/40">
                {people.map((person) => (
                  <li key={person.userId} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40">
                    <span className="relative shrink-0">
                      <AvatarCircle initials={initials(person.userName)} size={34} />
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-500" />
                      </span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-foreground">{person.userName}</p>
                      <p className="truncate text-[12px] text-muted-foreground">{person.email || "No email"}</p>
                      <p className="text-[11px] text-muted-foreground sm:hidden">{sinceLabel(person.activeSince)}</p>
                    </div>
                    <p className="hidden shrink-0 text-[12px] text-muted-foreground sm:block">
                      {sinceLabel(person.activeSince)}
                    </p>
                    <StatusBadge status="working" />
                    <button
                      type="button"
                      onClick={() => {
                        if (person.userId > 0) navigate(`/app/employees/${person.userId}`);
                      }}
                      aria-label={`Open ${person.userName}`}
                      className="group inline-flex shrink-0 items-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-[12px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950/80"
                    >
                      Open
                      <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
