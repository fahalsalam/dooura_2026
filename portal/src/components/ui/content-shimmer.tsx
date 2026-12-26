import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Rows that sit under an existing table header. */
export function TableShimmer({ rows = 6, className }: { rows?: number; className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading"
      className={cn("divide-y divide-border/40", className)}
    >
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 px-4 py-3">
          <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
          <Skeleton className="h-3 w-36 max-w-[40%]" />
          <Skeleton className="ml-auto hidden h-3 w-20 md:block" />
          <Skeleton className="hidden h-3 w-16 sm:block" />
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Compact lines for a card or panel body. */
export function PanelShimmer({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading"
      className={cn("flex w-full flex-col gap-2.5 px-1 py-2", className)}
    >
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-2.5 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** A page that is still fetching its main list or form. */
export function PageShimmer({ cards = false }: { cards?: boolean }) {
  if (cards) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading"
        className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="space-y-3 rounded-2xl border border-border/60 bg-card p-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div role="status" aria-busy="true" aria-label="Loading" className="space-y-4 p-4">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-10 w-full max-w-sm rounded-xl" />
      <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
        <TableShimmer rows={7} />
      </div>
    </div>
  );
}

/** Kanban columns while tasks are loading. */
export function KanbanShimmer({ columns = 4 }: { columns?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading"
      className="flex h-full min-h-[280px] w-full gap-3 overflow-hidden px-1"
    >
      {Array.from({ length: columns }).map((_, column) => (
        <div
          key={column}
          className="flex h-full min-w-[240px] flex-1 flex-col gap-2 rounded-2xl border border-border/60 bg-card p-3"
        >
          <Skeleton className="h-4 w-24" />
          {Array.from({ length: 3 }).map((__, card) => (
            <div key={card} className="space-y-2 rounded-xl border border-border/50 p-3">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
