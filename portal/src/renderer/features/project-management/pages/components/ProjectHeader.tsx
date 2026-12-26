import { Button } from "@/components/ui/button";
import { LayoutGrid, List, Plus } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";

interface ProjectHeaderProps {
  viewMode: "grid" | "list";
  onViewModeChange: (mode: "grid" | "list") => void;
  onCreateProject: () => void;
}

export function ProjectHeader({
  viewMode,
  onViewModeChange,
  onCreateProject,
}: ProjectHeaderProps) {
  return (
    <PageHeader
      title="Projects"
      description="Browse and manage your project portfolio"
      className="px-0 py-0 pb-4"
      actions={
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-lg bg-muted p-1">
            <Button
              variant={viewMode === "list" ? "secondary" : "ghost"}
              size="sm"
              className={`h-8 gap-2 px-3 ${
                viewMode === "list"
                  ? "bg-background shadow-sm"
                  : "text-muted-foreground"
              }`}
              onClick={() => onViewModeChange("list")}
            >
              <List className="h-4 w-4" />
              <span className="text-xs font-medium">List</span>
            </Button>
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className={`h-8 gap-2 px-3 ${
                viewMode === "grid"
                  ? "bg-background shadow-sm"
                  : "text-muted-foreground"
              }`}
              onClick={() => onViewModeChange("grid")}
            >
              <LayoutGrid className="h-4 w-4" />
              <span className="text-xs font-medium">Card</span>
            </Button>
          </div>
          <Button
            className="h-9 gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={onCreateProject}
          >
            <Plus className="h-4 w-4" />
            <span className="text-[13px] font-medium">Create new project</span>
          </Button>
        </div>
      }
    />
  );
}

export default ProjectHeader;
