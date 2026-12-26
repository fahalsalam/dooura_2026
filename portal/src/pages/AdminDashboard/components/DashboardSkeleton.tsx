import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const CARD =
  "rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden";

export function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-background" aria-busy="true" aria-label="Loading admin dashboard">
      <div className="space-y-4 px-4 py-4 sm:px-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={`metric-skeleton-${i}`} className={CARD}>
              <CardContent className="p-4">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="flex-1 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-8 w-8 rounded-xl" />
                      <Skeleton className="h-3 w-20 rounded-full" />
                    </div>
                    <Skeleton className="h-7 w-16 rounded-lg" />
                    <Skeleton className="h-3 w-24 rounded-full" />
                  </div>
                  <Skeleton className="h-16 w-16 rounded-full" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <Card key={`chart-${i}`} className={CARD}>
              <CardHeader className="space-y-2 border-b border-border/50 px-5 py-4">
                <Skeleton className="h-4 w-36 rounded-full" />
                <Skeleton className="h-3 w-48 rounded-full" />
              </CardHeader>
              <CardContent className="p-5">
                <Skeleton className="h-[220px] w-full rounded-2xl" />
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className={cn(CARD, "lg:col-span-2")}>
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/50 px-5 py-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-40 rounded-full" />
                <Skeleton className="h-3 w-56 rounded-full" />
              </div>
              <Skeleton className="h-5 w-14 rounded-full" />
            </CardHeader>
            <CardContent className="space-y-3 p-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 rounded-xl border border-border/40 bg-muted/15 p-3"
                >
                  <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-1/3 rounded-full" />
                    <Skeleton className="h-3 w-1/2 rounded-full" />
                  </div>
                  <Skeleton className="h-6 w-16 rounded-full" />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className={CARD}>
            <CardHeader className="space-y-2 border-b border-border/50 px-5 py-4">
              <Skeleton className="h-4 w-32 rounded-full" />
              <Skeleton className="h-3 w-40 rounded-full" />
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-3.5 w-24 rounded-full" />
                    <Skeleton className="h-3.5 w-8 rounded-full" />
                  </div>
                  <Skeleton className="h-2 w-full rounded-full" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default DashboardSkeleton;
