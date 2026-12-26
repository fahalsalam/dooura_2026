import { useMemo, useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Search, Check, X, Pencil, UserCog, UserPlus } from "lucide-react";
import type { TeamWithDetails } from "../utils";
import type { Employee } from "../types";
import { EmployeePositionLabel } from "./EmployeePositionLabel";
import { cn } from "@/lib/utils";
import { SESSION_TONE } from "@/pages/Dashboard/dashboardTheme";

interface EditTeamDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  team: TeamWithDetails | null;
  allEmployees: Employee[];
  onSave: (
    oldName: string,
    newName: string,
    memberIds: number[],
    managerId?: number
  ) => void;
  onDeactivate?: (teamId: number) => void;
  existingNames: string[];
  isDeactivating?: boolean;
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

export function EditTeamDialog({
  open,
  onOpenChange,
  team,
  allEmployees,
  onSave,
  onDeactivate,
  existingNames,
  isDeactivating = false,
}: EditTeamDialogProps) {
  const [newName, setNewName] = useState("");
  const [memberIds, setMemberIds] = useState<number[]>([]);
  const [managerId, setManagerId] = useState<string>("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (team) {
      setNewName(team.name);
      setMemberIds(team.employees.map((e) => e.id));
      setManagerId(team.managerId != null ? String(team.managerId) : "");
      setSearch("");
    }
  }, [team, open]);

  const selectedSet = useMemo(() => new Set(memberIds), [memberIds]);
  const currentMembers = allEmployees.filter((e) => selectedSet.has(e.id));
  const selectedManager = allEmployees.find((e) => String(e.id) === managerId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allEmployees;
    return allEmployees.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        (e.position ?? "").toLowerCase().includes(q) ||
        (e.roleName ?? "").toLowerCase().includes(q)
    );
  }, [allEmployees, search]);

  const toggle = (id: number) =>
    setMemberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  const handleManagerChange = (value: string) => {
    if (value === "none") {
      setManagerId("");
      return;
    }
    setManagerId(value);
    const id = Number(value);
    if (Number.isFinite(id) && !memberIds.includes(id)) {
      setMemberIds((prev) => [...prev, id]);
    }
  };

  const handleSubmit = () => {
    if (!team) return;
    const trimmed = newName.trim();
    if (!trimmed) {
      toast.error("Please enter a team name");
      return;
    }
    const nameChanged = trimmed !== team.name;
    if (
      nameChanged &&
      existingNames.some(
        (n) => n !== team.name && n.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      toast.error("Another team with this name already exists");
      return;
    }
    if (!managerId) {
      toast.error("Please select a team manager / reporter");
      return;
    }

    const parsedManagerId = Number(managerId);
    const finalMemberIds =
      Number.isFinite(parsedManagerId) && !memberIds.includes(parsedManagerId)
        ? [...memberIds, parsedManagerId]
        : memberIds;

    onSave(team.name, trimmed, finalMemberIds, parsedManagerId);
    onOpenChange(false);
  };

  if (!team) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg">
        <div className="border-b border-indigo-100/80 bg-gradient-to-br from-indigo-50/90 via-background to-emerald-50/40 px-6 pb-4 pt-6 dark:border-indigo-900/40 dark:from-indigo-950/40 dark:to-emerald-950/20">
          <DialogHeader className="space-y-3 text-left">
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
                  SESSION_TONE.working.well
                )}
              >
                <Pencil className={cn("h-4 w-4", SESSION_TONE.working.icon)} />
              </span>
              <div className="min-w-0 space-y-1">
                <DialogTitle className="text-base font-semibold tracking-tight">
                  Edit team
                </DialogTitle>
                <DialogDescription className="text-[12px] leading-relaxed">
                  Update the name, manager, and members for{" "}
                  <span className="font-medium text-foreground">{team.name}</span>.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="max-h-[min(70vh,560px)] space-y-5 overflow-y-auto px-6 py-5">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-team-name" className="text-[12px] font-medium">
                Team name
              </Label>
              <Input
                id="edit-team-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Site Alpha"
                className="h-9"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="edit-team-manager"
                className="flex items-center gap-1.5 text-[12px] font-medium"
              >
                <UserCog className="h-3.5 w-3.5 text-muted-foreground" />
                Team manager / Reporter
              </Label>
              <Select
                value={managerId || "none"}
                onValueChange={handleManagerChange}
              >
                <SelectTrigger id="edit-team-manager" className="h-9 w-full">
                  <SelectValue placeholder="Select team manager" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select team manager</SelectItem>
                  {allEmployees.map((emp) => (
                    <SelectItem key={emp.id} value={String(emp.id)}>
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-semibold",
                            colorFor(emp.name)
                          )}
                        >
                          {initials(emp.name)}
                        </span>
                        <span className="truncate">{emp.name}</span>
                        <span className="truncate text-muted-foreground">
                          ·{" "}
                          <EmployeePositionLabel
                            position={emp.position}
                            roleName={emp.roleName}
                          />
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedManager && (
                <div className="flex items-center gap-2 rounded-lg border border-border/50 bg-muted/25 px-2.5 py-2">
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-semibold",
                      colorFor(selectedManager.name)
                    )}
                  >
                    {initials(selectedManager.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold text-foreground">
                      {selectedManager.name}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      Team manager ·{" "}
                      <EmployeePositionLabel
                        position={selectedManager.position}
                        roleName={selectedManager.roleName}
                      />
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5 text-[12px] font-medium">
                <UserPlus className="h-3.5 w-3.5 text-muted-foreground" />
                Members
                <span className="font-normal text-muted-foreground">
                  {currentMembers.length} selected
                </span>
              </Label>
            </div>

            {currentMembers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {currentMembers.map((emp) => (
                  <span
                    key={emp.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background py-1 pl-1 pr-1.5 text-[11px] shadow-sm"
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-semibold",
                        colorFor(emp.name)
                      )}
                    >
                      {initials(emp.name)}
                    </span>
                    <span className="max-w-[110px] truncate font-medium">
                      {emp.name}
                    </span>
                    {String(emp.id) === managerId && (
                      <span
                        className={cn(
                          "rounded px-1 py-0.5 text-[9px] font-semibold",
                          SESSION_TONE.working.soft,
                          SESSION_TONE.working.text
                        )}
                      >
                        Mgr
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => toggle(emp.id)}
                      className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Remove ${emp.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="overflow-hidden rounded-xl border border-border/60 bg-muted/15">
              <div className="search-field border-b border-border/50 bg-background/70 px-2.5 py-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search to add or remove…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-8 border-0 bg-transparent pl-8 shadow-none focus-visible:ring-0"
                  />
                </div>
              </div>
              <div className="max-h-52 overflow-y-auto">
                {filtered.length === 0 ? (
                  <p className="px-3 py-8 text-center text-[12px] text-muted-foreground">
                    No employees found.
                  </p>
                ) : (
                  filtered.map((emp) => {
                    const isSel = selectedSet.has(emp.id);
                    const isManager = String(emp.id) === managerId;
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => toggle(emp.id)}
                        className={cn(
                          "flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-indigo-50/60 dark:hover:bg-indigo-950/25",
                          isSel && "bg-primary/[0.06]"
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                            colorFor(emp.name)
                          )}
                        >
                          {initials(emp.name)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="block truncate text-[13px] font-medium">
                              {emp.name}
                            </span>
                            {isManager && (
                              <span
                                className={cn(
                                  "rounded px-1 py-0.5 text-[9px] font-semibold",
                                  SESSION_TONE.working.soft,
                                  SESSION_TONE.working.text
                                )}
                              >
                                Manager
                              </span>
                            )}
                          </span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            <EmployeePositionLabel
                              position={emp.position}
                              roleName={emp.roleName}
                            />
                          </span>
                        </span>
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                            isSel
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/25 bg-background"
                          )}
                        >
                          {isSel && <Check className="h-3 w-3" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 border-t border-border/60 bg-muted/20 px-6 py-4 sm:justify-between">
          {team.teamId != null && onDeactivate && team.isActive !== false ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={isDeactivating}
              onClick={() => onDeactivate(team.teamId as number)}
            >
              {isDeactivating ? "Deactivating…" : "Deactivate team"}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-9"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              className="h-9 bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={handleSubmit}
            >
              Save changes
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
