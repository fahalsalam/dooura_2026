import React from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type IconActionButtonVariant =
  | "primary"
  | "danger"
  | "neutral"
  | "ghost";

const iconButtonVariants: Record<IconActionButtonVariant, string> = {
  primary: "bg-indigo-600 text-white hover:bg-indigo-500  shadow-indigo-600/20",
  danger: "bg-red-600 text-white hover:bg-red-500  shadow-red-600/20",
  neutral: "bg-gray-600 text-white hover:bg-gray-800  shadow-gray-900/20",
  ghost:
    "bg-card text-muted-foreground border border-border hover:bg-muted shadow-sm",
};

export interface IconActionButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label: string;
  variant?: IconActionButtonVariant;
}

export const IconActionButton = React.forwardRef<
  HTMLButtonElement,
  IconActionButtonProps
>(({ icon: Icon, label, variant = "neutral", className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    aria-label={label}
    className={cn(
      "h-10 w-10 rounded-full flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500 disabled:opacity-50 disabled:pointer-events-none",
      iconButtonVariants[variant],
      className
    )}
    {...props}
  >
    <Icon className="h-4 w-4" />
    <span className="sr-only">{label}</span>
  </button>
));
IconActionButton.displayName = "IconActionButton";
