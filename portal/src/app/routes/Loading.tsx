import { DoouraLogo } from "@/components/DoouraLogo";
import { Skeleton } from "@/components/ui/skeleton";

/** Boot screen. Same frame as the app, so nothing jumps when it is ready. */
const Loading = () => (
  <div className="flex h-svh overflow-hidden bg-background" role="status" aria-live="polite" aria-label="Loading Dooura">
    <aside className="hidden w-56 shrink-0 flex-col border-r md:flex">
      <div className="flex h-14 items-center gap-2.5 px-3">
        <DoouraLogo className="h-7 w-7" />
        <span className="text-base font-semibold">Dooura</span>
      </div>
      <div className="space-y-4 px-4 pt-6">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-4 w-28" />
        ))}
      </div>
    </aside>
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 md:px-6">
        <Skeleton className="h-9 w-full max-w-sm" />
        <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
      </div>
      <div className="space-y-4 p-4 md:p-6">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-52 w-full" />
      </div>
    </div>
  </div>
);

export default Loading;
