import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function EmployeeSkeleton() {
  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* Header Skeleton */}
      <div className="px-6 pb-2 border-b space-y-2">
        {/* Top Row: Title and Actions */}
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-32" />
          <div className="flex items-center gap-3">
            <div className="flex items-center border rounded-md p-1 bg-muted/30">
              <Skeleton className="h-8 w-20 rounded-sm" />
              <Skeleton className="h-8 w-20 rounded-sm" />
            </div>
            <Skeleton className="h-10 w-40" />
          </div>
        </div>

        {/* Bottom Row: Filters and Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center translate-y-3 gap-1 overflow-x-auto pb-1">
            <div className="flex items-center -translate-y-2 justify-center pl-1">
              <Skeleton className="h-4 w-4 rounded-sm" />
            </div>
            {[...Array(7)].map((_, index) => (
              <Skeleton key={index} className="h-8 w-20 rounded-sm" />
            ))}
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            <Skeleton className="h-10 w-[250px]" />
            <Skeleton className="h-10 w-24" />
          </div>
        </div>
      </div>

      {/* Content Section - Grid View Skeleton */}
      <div className="flex-1 overflow-hidden p-5 bg-muted/10">
        <div className="h-full overflow-y-auto pr-2 pb-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-3">
            {[...Array(6)].map((_, index) => (
              <Card
                key={index}
                className="flex h-full flex-col items-center rounded-2xl border border-border/60 bg-card shadow-sm"
              >
                <CardContent className="p-4 w-full">
                  <div className="flex w-full flex-row items-start justify-between space-y-0 pb-1 pt-4">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <Skeleton className="h-10 w-10 rounded-full" />
                      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                    </div>
                    <Skeleton className="h-8 w-8 rounded" />
                  </div>
                  <hr className="w-[90%] mb-2 my-2" />
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-3.5 w-3.5 rounded" />
                      <Skeleton className="h-3 w-40" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-3.5 w-3.5 rounded" />
                      <Skeleton className="h-3 w-32" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-3.5 w-3.5 rounded" />
                      <Skeleton className="h-3 w-28" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-3.5 w-3.5 rounded" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                  <div className="mt-4 pt-2 border-t">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="h-4 w-12" />
                      </div>
                      <div className="space-y-1">
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="h-4 w-12" />
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    <Skeleton className="h-6 w-24 rounded-full" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Footer - Pagination Skeleton */}
      <div className="px-4 pt-2 border-t bg-background">
        <div className="flex items-center justify-end px-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-8 rounded" />
            <Skeleton className="h-8 w-8 rounded" />
            <Skeleton className="h-8 w-8 rounded" />
            <Skeleton className="h-8 w-8 rounded" />
            <Skeleton className="h-8 w-8 rounded" />
            <Skeleton className="h-8 w-8 rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default EmployeeSkeleton;

