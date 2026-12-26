import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const CARD = "rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden";

export function ProjectSkeleton() {
  return (
    <div className="min-h-screen bg-background" aria-busy="true" aria-label="Loading projects">
      <div className="space-y-4 px-4 py-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={`stat-skeleton-${i}`} className={CARD}>
              <CardContent className="p-4">
                <div className="mb-1 flex items-start justify-between gap-3">
                  <div className="flex-1 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-8 w-8 rounded-xl" />
                      <Skeleton className="h-3 w-20 rounded-full" />
                    </div>
                    <Skeleton className="h-7 w-14 rounded-lg" />
                    <Skeleton className="h-3 w-16 rounded-full" />
                  </div>
                  <Skeleton className="h-14 w-14 rounded-full" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className={CARD}>
          <CardHeader className="border-b border-border/50 px-5 py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-4 w-32 rounded-full" />
                <Skeleton className="h-3 w-48 rounded-full" />
              </div>
              <Skeleton className="h-9 w-24 rounded-xl" />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="border-b border-border/50 bg-muted/30 px-4 py-3">
              <div className="grid grid-cols-8 gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={`header-${i}`} className="h-3 w-full rounded-full" />
                ))}
              </div>
            </div>

            <div className="divide-y divide-border/50">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={`row-skeleton-${i}`} className="px-4 py-4">
                  <div className="grid grid-cols-8 items-center gap-4">
                    <div className="col-span-2 space-y-1.5">
                      <Skeleton className="h-4 w-32 rounded-full" />
                      <Skeleton className="h-3 w-48 rounded-full" />
                    </div>
                    <Skeleton className="h-6 w-20 rounded-full" />
                    <div className="min-w-[120px] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Skeleton className="h-3 w-12 rounded-full" />
                        <Skeleton className="h-3 w-8 rounded-full" />
                      </div>
                      <Skeleton className="h-1.5 w-full rounded-full" />
                    </div>
                    <Skeleton className="h-4 w-20 rounded-full" />
                    <Skeleton className="h-4 w-12 rounded-full" />
                    <Skeleton className="h-3 w-16 rounded-full" />
                    <div className="flex items-center justify-end gap-1">
                      <Skeleton className="h-8 w-8 rounded-lg" />
                      <Skeleton className="h-8 w-8 rounded-lg" />
                      <Skeleton className="h-8 w-8 rounded-lg" />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-border/50 px-4 py-3">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3 w-32 rounded-full" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-8 rounded-lg" />
                  <Skeleton className="h-8 w-8 rounded-lg" />
                  <Skeleton className="h-8 w-20 rounded-lg" />
                  <Skeleton className="h-8 w-8 rounded-lg" />
                  <Skeleton className="h-8 w-8 rounded-lg" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default ProjectSkeleton;
