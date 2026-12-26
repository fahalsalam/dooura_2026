import * as React from "react"

import { cn } from "@/lib/utils"

const Empty = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="empty"
    className={cn("flex min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-lg p-6 text-center md:p-10", className)}
    {...props}
  />
)

const EmptyHeader = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="empty-header" className={cn("flex max-w-sm flex-col items-center gap-1.5 text-center", className)} {...props} />
)

const EmptyTitle = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="empty-title" className={cn("text-sm font-semibold", className)} {...props} />
)

const EmptyDescription = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="empty-description" className={cn("text-sm text-muted-foreground", className)} {...props} />
)

const EmptyContent = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="empty-content" className={cn("flex w-full max-w-sm flex-col items-center gap-3 text-sm", className)} {...props} />
)

export { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyContent }
