import { useMemo } from "react";
import { Users2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTeamsQuery } from "@/renderer/features/employee/api/hooks";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";

type Props = {
  value: number | null;
  onChange: (teamId: number | null) => void;
  /** Render with light label text for use on a gradient hero banner. */
  onHero?: boolean;
};

/**
 * Team list for the Team Manager dashboard:
 * - Admin → all active teams (picker shown)
 * - Manager → only teams they manage (picker hidden; auto-selected)
 */
export function useTeamDashboardTeams() {
  const authUser = useAppSelector(selectAuthUser);
  const isAdmin = useAppSelector(selectIsAdmin);
  const teamsQuery = useTeamsQuery();
  const managerUserId = authUser?.userId ?? null;

  const teams = useMemo(() => {
    const list = (teamsQuery.data ?? []).filter((t) => {
      if (t.teamId == null || !Number.isFinite(t.teamId) || t.isActive === false) {
        return false;
      }
      if (isAdmin) return true;
      if (managerUserId == null) return false;
      return Number(t.managerId) === Number(managerUserId);
    });
    return [...list].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    );
  }, [teamsQuery.data, managerUserId, isAdmin]);

  return {
    teams,
    isLoading: teamsQuery.isLoading,
    isAdmin,
    managerUserId,
  };
}

/** @deprecated Prefer `useTeamDashboardTeams` */
export function useManagedTeams() {
  return useTeamDashboardTeams();
}

/** Admin-only team switcher for the Team Manager dashboard. */
export function TeamDashboardTeamPicker({ value, onChange, onHero = false }: Props) {
  const { teams, isLoading } = useTeamDashboardTeams();

  const selectValue =
    value != null && teams.some((t) => t.teamId === value)
      ? String(value)
      : teams[0]?.teamId != null
        ? String(teams[0].teamId)
        : undefined;

  return (
    <div className="flex items-center gap-2 shrink-0">
      <span
        className={`text-xs font-medium whitespace-nowrap ${
          onHero ? "text-white/80" : "text-muted-foreground"
        }`}
      >
        Team
      </span>
      <Select
        value={selectValue}
        onValueChange={(v) => {
          const id = Number(v);
          onChange(Number.isFinite(id) && id > 0 ? id : null);
        }}
        disabled={isLoading || teams.length === 0}
      >
        <SelectTrigger className={`h-9 w-[min(100vw-9rem,260px)] rounded-xl bg-background text-xs text-foreground sm:w-64 ${
            onHero ? "border-white/20 shadow-sm" : ""
          }`}>
          <div className="flex min-w-0 items-center gap-2">
            <Users2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <SelectValue placeholder={teams.length === 0 && !isLoading ? "No teams" : "Select team"}>
              {/* Show only the team name in the trigger (the list rows also show member counts). */}
              <span className="block truncate text-left text-foreground">
                {teams.find((t) => String(t.teamId) === selectValue)?.name}
              </span>
            </SelectValue>
          </div>
        </SelectTrigger>
        <SelectContent>
          {teams.map((t) => (
            <SelectItem key={t.teamId} value={String(t.teamId)}>
              <span className="flex items-center gap-2">
                <span className="truncate">{t.name}</span>
                <span className="text-[10px] text-muted-foreground tabular-nums">
                  {t.employees.length} member{t.employees.length !== 1 ? "s" : ""}
                </span>
              </span>
            </SelectItem>
          ))}
          {!isLoading && teams.length === 0 ? (
            <div className="px-2 py-4 text-center text-xs text-muted-foreground">
              No teams available
            </div>
          ) : null}
        </SelectContent>
      </Select>
    </div>
  );
}
