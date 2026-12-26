import { LayoutGrid, List, Search, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useProjectFilters } from "@/contexts/ProjectFilterContext";
import { hasPermission } from "@/utils/permission-utils";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";

/**
 * Projects list controls hosted in the top nav bar (moved out of the page body):
 * List/Card view switcher and project search.
 * All state lives in ProjectFilterContext so the page stays in sync.
 */
export function ProjectNavControls() {
  const {
    searchTerm,
    setSearchTerm,
    viewMode,
    setViewMode,
  } = useProjectFilters();

  return (
    <div className="flex items-center gap-3">
      <div
        className="inline-flex items-center rounded-xl border border-border/70 bg-muted/50 p-1 dark:bg-muted/30"
        role="group"
        aria-label="Project view"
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
          placeholder="Search projects"
          className="search-field h-10 w-[200px] rounded-xl border-border/70 bg-muted/40 pl-9 text-[13px] shadow-none focus-visible:border-primary/40 focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-primary/15 xl:w-[260px]"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>
    </div>
  );
}

/**
 * "Create new project" — kept separate so the nav bar can pin it to the right
 * group. Same create-permission gating as the page.
 */
export function ProjectCreateButton() {
  const navigate = useNavigate();
  const user = useAppSelector(selectAuthUser);
  const isAdmin = useAppSelector(selectIsAdmin);
  const roleContext = user?.roleContext ?? null;
  const canCreateProjects =
    isAdmin || hasPermission("projectmanagement", "create", roleContext);

  if (!canCreateProjects) return null;

  return (
    <Button
      onClick={() => navigate("/app/projects/new")}
      className="h-10 gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
    >
      <Plus className="h-3.5 w-3.5" />
      <span className="hidden lg:inline">Create new project</span>
    </Button>
  );
}

export default ProjectNavControls;
