import { Button } from "@/components/ui/button";
import { UserPlus, Plus } from "lucide-react";

interface EmptyStateProps {
  hasFilters: boolean;
  onAddEmployee?: () => void;
}

export function EmptyState({ hasFilters, onAddEmployee }: EmptyStateProps) {
  return (
    <div className="text-center h-full flex flex-col items-center justify-center py-12">
      <div className="mx-auto w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
        <UserPlus className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="text-base font-semibold mb-2 text-foreground">
        No employees found
      </h3>
      <p className="text-sm text-muted-foreground max-w-sm mx-auto">
        {hasFilters
          ? "Try adjusting your filters to see more employees."
          : "Add your first employee to get started with employee management."}
      </p>
      {!hasFilters && onAddEmployee && (
        <Button className="mt-4" onClick={onAddEmployee} size="sm">
          <Plus className="mr-2 h-4 w-4" />
          Add First Employee
        </Button>
      )}
    </div>
  );
}

export default EmptyState;

