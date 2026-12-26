import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
  /** Optional leading icon or control shown before the title. */
  leading?: ReactNode;
}

/**
 * Shared in-page header used under the app chrome.
 * Keeps title size, spacing, and action alignment consistent across pages.
 */
export function PageHeader({
  title,
  description,
  actions,
  className,
  leading,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex shrink-0 flex-wrap items-end justify-between gap-x-4 gap-y-3 px-6 py-4",
        className
      )}
    >
      <div className="min-w-0 flex items-start gap-2.5">
        {leading ? <div className="mt-0.5 shrink-0 text-muted-foreground">{leading}</div> : null}
        <div className="min-w-0">
          <h1 className="text-[15px] font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          {description ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

export default PageHeader;
