import { Button } from "@/components/ui/button";
import { Clock, RefreshCw } from "lucide-react";

interface EmptyStateProps {
  hasFilters: boolean;
  onRefresh?: () => void;
}

export function EmptyState({ hasFilters, onRefresh }: EmptyStateProps) {
  return (
    <div className="text-center h-full flex flex-col items-center justify-center py-12">
      <div className="mx-auto w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
        <Clock className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="text-base font-semibold mb-2 text-foreground">
        No attendance records found
      </h3>
      <p className="text-sm text-muted-foreground max-w-sm mx-auto">
        {hasFilters
          ? "Try adjusting your filters to see more records."
          : "No attendance records available for the selected date."}
      </p>
      {onRefresh && (
        <Button className="mt-4" onClick={onRefresh} size="sm" variant="outline">
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      )}
    </div>
  );
}

export default EmptyState;

