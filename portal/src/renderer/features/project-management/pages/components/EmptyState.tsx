import { Button } from "@/components/ui/button";
import { FolderPlus, Plus } from "lucide-react";

interface EmptyStateProps {
  hasFilters: boolean;
  onCreateProject?: () => void;
}

export function EmptyState({ hasFilters, onCreateProject }: EmptyStateProps) {
  return (
    <div className="text-center h-full  flex flex-col items-center justify-center py-12">
      <div className="mx-auto w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
        <FolderPlus className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="text-base font-semibold mb-2 text-foreground">
        No projects found
      </h3>
      <p className="text-sm text-muted-foreground max-w-sm mx-auto">
        {hasFilters
          ? "Try adjusting your filters to see more projects."
          : "Create your first project to get started with project management."}
      </p>
      {!hasFilters && onCreateProject && (
        <Button className="mt-4" onClick={onCreateProject} size="sm">
          <Plus className="mr-2 h-4 w-4" />
          Create First Project
        </Button>
      )}
    </div>
  );
}

export default EmptyState;
