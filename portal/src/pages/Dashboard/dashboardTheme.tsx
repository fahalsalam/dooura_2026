/**
 * Dooura dashboard language — white cards, soft tint accents, indigo primary.
 * Color on metrics / status / progress — not rainbow washes on every surface.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const DASHBOARD_CARD =
  "rounded-2xl border border-border/50 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:bg-card";

export const DASHBOARD_CARD_HEADER =
  "flex items-center gap-2.5 border-b border-border/40 px-4 py-3";

export const DASHBOARD_CARD_BODY = "px-4 py-4";

/** Shared clamp so dashboard panels stay even and scroll inside. */
export const DASHBOARD_SECTION =
  "flex min-h-[22rem] max-h-[28rem] flex-col overflow-hidden";

export const DASHBOARD_ICON_WELL =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border";

export const DASH_TYPE = {
  title: "text-sm font-semibold tracking-tight text-foreground",
  description: "text-[12px] leading-snug text-muted-foreground",
  label: "text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground",
  body: "text-[13px] leading-snug text-foreground",
  meta: "text-[12px] text-muted-foreground",
  valueLg: "text-2xl font-semibold tabular-nums tracking-tight text-foreground",
  valueMd: "text-xl font-semibold tabular-nums tracking-tight text-foreground",
  valueSm: "text-sm font-semibold tabular-nums text-foreground",
  badge: "text-[10px] font-semibold",
  emptyTitle: "text-sm font-semibold text-foreground",
  emptyBody: "text-[12px] text-muted-foreground",
} as const;

export const DASH_LINK = "text-primary";

/** Soft semantic tones — indigo / amber / violet / emerald only. */
export const SESSION_TONE = {
  working: {
    label: "Working",
    text: "text-indigo-700 dark:text-indigo-300",
    icon: "text-indigo-600 dark:text-indigo-400",
    well: "border-indigo-200/70 bg-indigo-50 text-indigo-600 dark:border-indigo-800/40 dark:bg-indigo-950/40 dark:text-indigo-300",
    soft: "border-indigo-100/80 bg-gradient-to-br from-indigo-50/90 via-white to-white dark:from-indigo-950/30 dark:via-card dark:to-card",
    solid: "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600",
    outline:
      "border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800/40 dark:text-indigo-300 dark:hover:bg-indigo-950/30",
    badge: "bg-indigo-600 text-white border-transparent",
    ring: "stroke-indigo-500",
    ringSoft: "stroke-indigo-400/30",
    bar: "bg-indigo-500",
    glow: "",
  },
  break: {
    label: "Break",
    text: "text-amber-700 dark:text-amber-300",
    icon: "text-amber-600 dark:text-amber-400",
    well: "border-amber-200/70 bg-amber-50 text-amber-600 dark:border-amber-800/40 dark:bg-amber-950/40 dark:text-amber-300",
    soft: "border-amber-100/80 bg-gradient-to-br from-amber-50/90 via-white to-white dark:from-amber-950/30 dark:via-card dark:to-card",
    solid: "bg-amber-600 hover:bg-amber-700 text-white border-amber-600",
    outline:
      "border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-800/40 dark:text-amber-300 dark:hover:bg-amber-950/30",
    badge:
      "bg-amber-100 text-amber-800 border-transparent dark:bg-amber-900/40 dark:text-amber-200",
    ring: "stroke-amber-500",
    ringSoft: "stroke-amber-400/30",
    bar: "bg-amber-500",
    glow: "",
  },
  lunch: {
    label: "Lunch",
    text: "text-violet-700 dark:text-violet-300",
    icon: "text-violet-600 dark:text-violet-400",
    well: "border-violet-200/70 bg-violet-50 text-violet-600 dark:border-violet-800/40 dark:bg-violet-950/40 dark:text-violet-300",
    soft: "border-violet-100/80 bg-gradient-to-br from-violet-50/90 via-white to-white dark:from-violet-950/30 dark:via-card dark:to-card",
    solid: "bg-violet-600 hover:bg-violet-700 text-white border-violet-600",
    outline:
      "border-violet-200 text-violet-700 hover:bg-violet-50 dark:border-violet-800/40 dark:text-violet-300 dark:hover:bg-violet-950/30",
    badge:
      "bg-violet-100 text-violet-800 border-transparent dark:bg-violet-900/40 dark:text-violet-200",
    ring: "stroke-violet-500",
    ringSoft: "stroke-violet-400/30",
    bar: "bg-violet-500",
    glow: "",
  },
  done: {
    label: "Done",
    text: "text-emerald-700 dark:text-emerald-300",
    icon: "text-emerald-600 dark:text-emerald-400",
    well: "border-emerald-200/70 bg-emerald-50 text-emerald-600 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300",
    soft: "border-emerald-100/80 bg-gradient-to-br from-emerald-50/90 via-white to-white dark:from-emerald-950/30 dark:via-card dark:to-card",
    solid: "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600",
    outline:
      "border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800/40 dark:text-emerald-300 dark:hover:bg-emerald-950/30",
    badge:
      "bg-emerald-100 text-emerald-800 border-transparent dark:bg-emerald-900/40 dark:text-emerald-200",
    ring: "stroke-emerald-500",
    ringSoft: "stroke-emerald-400/30",
    bar: "bg-emerald-500",
    glow: "",
  },
} as const;

export type SessionToneKey = keyof typeof SESSION_TONE;

export function SectionHeader({
  icon,
  iconWell,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  iconWell?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(DASHBOARD_CARD_HEADER, "justify-between", className)}>
      <div className="min-w-0">
        <div className={cn("flex items-center gap-2.5", DASH_TYPE.title)}>
          {icon ? (
            <div className={cn(DASHBOARD_ICON_WELL, iconWell ?? SESSION_TONE.working.well)}>
              {icon}
            </div>
          ) : null}
          <span className="truncate">{title}</span>
        </div>
        {description ? (
          <p
            className={cn(
              DASH_TYPE.description,
              "mt-0.5",
              icon && "pl-[2.625rem]"
            )}
          >
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
