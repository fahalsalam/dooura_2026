import { LayoutGrid, List, Search, Plus, Users2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEmployeeFilters } from "@/contexts/EmployeeFilterContext";

/**
 * Employees list controls hosted in the top nav bar (moved out of the page body):
 * List/Card switcher and search. All state lives in EmployeeFilterContext so
 * the page stays in sync. On the Teams tab this becomes a Teams label plus
 * team search (list/card stays on the employees tab).
 */
export function EmployeeNavControls() {
  const {
    searchTerm,
    setSearchTerm,
    viewMode,
    setViewMode,
    activeView,
  } = useEmployeeFilters();

  if (activeView === "teams") {
    return (
      <div className="flex items-center gap-3">
        <div className="flex shrink-0 items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300">
            <Users2 className="h-4 w-4" />
          </div>
          <p className="text-sm font-semibold tracking-tight text-foreground">Teams</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search teams"
            aria-label="Search teams"
            className="search-field h-10 w-[200px] rounded-xl border-border/70 bg-muted/40 pl-9 text-[13px] shadow-none focus-visible:border-primary/40 focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-primary/15 xl:w-[260px]"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <div
        className="inline-flex items-center rounded-xl border border-border/70 bg-muted/50 p-1 dark:bg-muted/30"
        role="group"
        aria-label="Employee view"
      >
        <Button
          type="button"
          variant={viewMode === "list" ? "secondary" : "ghost"}
          size="sm"
          aria-pressed={viewMode === "list"}
          onClick={() => setViewMode("list")}
          className="h-8 gap-1.5 rounded-lg px-3 text-xs font-semibold"
        >
          <List className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">List</span>
        </Button>
        <Button
          type="button"
          variant={viewMode === "grid" ? "secondary" : "ghost"}
          size="sm"
          aria-pressed={viewMode === "grid"}
          onClick={() => setViewMode("grid")}
          className="h-8 gap-1.5 rounded-lg px-3 text-xs font-semibold"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Card</span>
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search employees"
          className="search-field h-10 w-[200px] rounded-xl border-border/70 bg-muted/40 pl-9 text-[13px] shadow-none focus-visible:border-primary/40 focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-primary/15 xl:w-[260px]"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>
    </div>
  );
}

/**
 * "Add Employee" — pinned to the nav bar's right group. Only shown on the "All"
 * tab (employees view, no status/department filter). Signals the page (via
 * context) to open its create dialog.
 */
export function EmployeeAddButton() {
  const { requestAddEmployee, activeView, statusFilter, departmentFilter } =
    useEmployeeFilters();

  const isAllTab =
    activeView === "employees" &&
    statusFilter === "all" &&
    departmentFilter === "all";

  if (!isAllTab) return null;

  return (
    <Button
      onClick={requestAddEmployee}
      className="h-10 gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
    >
      <Plus className="h-3.5 w-3.5" />
      <span className="hidden lg:inline">Add Employee</span>
    </Button>
  );
}

/** "Create team" — pinned to the nav bar's right group while the Teams tab is open. */
export function TeamCreateButton() {
  const { requestCreateTeam, activeView } = useEmployeeFilters();

  if (activeView !== "teams") return null;

  return (
    <Button
      type="button"
      onClick={requestCreateTeam}
      className="h-10 gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
    >
      <Plus className="h-3.5 w-3.5" />
      <span className="hidden lg:inline">Create team</span>
    </Button>
  );
}

export default EmployeeNavControls;
