import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const CARD = "rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden";

export function AttendanceSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-background" aria-busy="true" aria-label="Loading attendance">
      <div className="space-y-3 border-b border-border/50 px-6 pb-3 pt-2">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-6 w-36 rounded-full" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-24 rounded-xl" />
            <Skeleton className="h-10 w-40 rounded-xl" />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-full max-w-md rounded-xl" />
          <Skeleton className="h-10 w-24 rounded-xl" />
        </div>
      </div>

      <div className="px-6 pt-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {[...Array(6)].map((_, index) => (
            <Card key={index} className={CARD}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="space-y-2">
                    <Skeleton className="h-3 w-20 rounded-full" />
                    <Skeleton className="h-7 w-14 rounded-lg" />
                  </div>
                  <Skeleton className="h-9 w-9 rounded-xl" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-hidden p-6">
        <Card className={CARD}>
          <CardContent className="space-y-3 p-5">
            <div className="mb-2 flex items-center gap-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-4 w-24 rounded-full" />
              ))}
            </div>
            {[...Array(8)].map((_, index) => (
              <div
                key={index}
                className="flex items-center gap-3 rounded-xl border border-border/40 bg-muted/15 px-3 py-3"
              >
                <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                <Skeleton className="h-3.5 w-32 rounded-full" />
                <Skeleton className="h-3.5 w-24 rounded-full" />
                <Skeleton className="ml-auto h-6 w-20 rounded-full" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default AttendanceSkeleton;
