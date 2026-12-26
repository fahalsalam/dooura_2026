import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Users2,
  Building2,
  Pencil,
  UserPlus,
  CircleDot,
} from "lucide-react";
import { TeamWithDetails } from "../utils";
import { EmployeePositionLabel } from "./EmployeePositionLabel";
import { cn } from "@/lib/utils";
import { DASHBOARD_CARD, DASHBOARD_CARD_HEADER } from "@/pages/Dashboard/dashboardTheme";

interface TeamCardProps {
  team: TeamWithDetails;
  onEdit?: (team: TeamWithDetails) => void;
}

const AVATAR_COLORS = [
  "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
  "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
  "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
];

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function colorFor(name: string) {
  return AVATAR_COLORS[(name.charCodeAt(0) || 0) % AVATAR_COLORS.length];
}

export function TeamCard({ team, onEdit }: TeamCardProps) {
  const {
    name,
    employees,
    activeCount,
    departments,
    managerId,
    managerName,
    isActive = true,
  } = team;
  const inactiveCount = Math.max(0, employees.length - activeCount);
  const preview = employees.slice(0, 4);
  const extra = Math.max(0, employees.length - preview.length);
  const resolvedManagerName =
    managerName ||
    (managerId != null
      ? employees.find((e) => e.id === managerId)?.name
      : undefined);

  return (
    <section
      className={cn(
        DASHBOARD_CARD,
        "group flex h-full flex-col overflow-hidden transition-colors hover:border-indigo-300/60 dark:hover:border-indigo-700/50"
      )}
    >
      <div className={cn(DASHBOARD_CARD_HEADER, "justify-between gap-2")}>
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300">
            <Users2 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-foreground">{name}</h3>
            {resolvedManagerName && (
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                Manager:{" "}
                <span className="font-medium text-foreground">
                  {resolvedManagerName}
                </span>
              </p>
            )}
            <div className="mt-0.5 flex flex-wrap items-center gap-1">
              {!isActive && (
                <span className="rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                  Inactive
                </span>
              )}
              <span className="rounded-md border border-border/55 bg-muted/40 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
                {employees.length} member{employees.length !== 1 ? "s" : ""}
              </span>
              {activeCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <CircleDot className="h-2.5 w-2.5" />
                  {activeCount} active
                </span>
              )}
              {inactiveCount > 0 && (
                <span className="rounded-md border border-border/55 bg-muted/30 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {inactiveCount} inactive
                </span>
              )}
            </div>
          </div>
        </div>

        {onEdit && (
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 shrink-0 rounded-xl border-border/60"
            onClick={() => onEdit(team)}
            aria-label="Edit team"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 px-3.5 py-3">
        {/* Avatar stack + departments */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center">
            {employees.length === 0 ? (
              <span className="text-[11px] text-muted-foreground">No members</span>
            ) : (
              <div className="flex -space-x-2">
                {preview.map((emp) => (
                  <div
                    key={emp.id}
                    title={emp.name}
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-full border-2 border-card text-[10px] font-semibold",
                      colorFor(emp.name)
                    )}
                  >
                    {initials(emp.name)}
                  </div>
                ))}
                {extra > 0 && (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-semibold text-muted-foreground">
                    +{extra}
                  </div>
                )}
              </div>
            )}
          </div>

          {departments.length > 0 && (
            <div className="flex min-w-0 flex-wrap justify-end gap-1">
              {departments.slice(0, 2).map((d) => (
                <Badge
                  key={d}
                  variant="outline"
                  className="max-w-[120px] truncate gap-1 border-violet-200 bg-violet-50 text-[10px] font-semibold text-violet-700 dark:border-violet-800/40 dark:bg-violet-950/40 dark:text-violet-300"
                >
                  <Building2 className="h-3 w-3 shrink-0" />
                  {d}
                </Badge>
              ))}
              {departments.length > 2 && (
                <span className="text-[10px] text-muted-foreground">
                  +{departments.length - 2}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Member list */}
        {employees.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border/55 bg-muted/20 px-3 py-6 text-center">
            <UserPlus className="h-5 w-5 text-muted-foreground/50" />
            <p className="text-[11px] font-medium text-foreground">No members yet</p>
            <p className="text-[10px] text-muted-foreground">
              Edit the team to add people.
            </p>
          </div>
        ) : (
          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
            {employees.slice(0, 8).map((emp) => (
              <li
                key={emp.id}
                className="flex items-center gap-2.5 rounded-xl border border-border/60 bg-card px-2 py-1.5 transition-colors hover:bg-muted/40"
              >
                <div
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                    colorFor(emp.name)
                  )}
                >
                  {initials(emp.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold text-foreground">
                    {emp.name}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    <EmployeePositionLabel
                      position={emp.position}
                      roleName={emp.roleName}
                    />
                  </p>
                </div>
                <span
                  className={cn(
                    "h-1.5 w-1.5 shrink-0 rounded-full",
                    emp.status === "active"
                      ? "bg-emerald-500"
                      : emp.status === "on-leave"
                        ? "bg-amber-500"
                        : "bg-muted-foreground/40"
                  )}
                  title={
                    emp.status === "active"
                      ? "Active"
                      : emp.status === "on-leave"
                        ? "On leave"
                        : "Inactive"
                  }
                />
              </li>
            ))}
            {employees.length > 8 && (
              <li className="px-2 py-1 text-center text-[10px] font-medium text-muted-foreground">
                +{employees.length - 8} more members
              </li>
            )}
          </ul>
        )}

        {onEdit && (
          <Button
            variant="outline"
            size="sm"
            className="mt-auto h-9 w-full rounded-xl border-indigo-200 bg-indigo-50 text-[12px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800/40 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950/80"
            onClick={() => onEdit(team)}
          >
            Manage team
          </Button>
        )}
      </div>
    </section>
  );
}
