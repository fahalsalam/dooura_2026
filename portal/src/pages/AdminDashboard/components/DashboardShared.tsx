import React, { useMemo } from "react";
import { Area, AreaChart, ResponsiveContainer, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { getDueDateInfo, fmtDate } from "../dashboardData";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { DASHBOARD_CARD, DASH_TYPE } from "@/pages/Dashboard/dashboardTheme";

// ─── Accent palette (single source of truth for icon wells + chart colours) ──
/**
 * `sky` / `teal` are legacy aliases kept so old call-sites compile —
 * they resolve to `indigo` / `emerald`. Prefer the canonical names in new code.
 */
export type KPIAccent = "indigo" | "violet" | "emerald" | "amber" | "rose" | "slate" | "sky" | "teal";

const BASE_ACCENT = {
  indigo: {
    well: "bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300",
    color: "#4f46e5",
  },
  violet: {
    well: "bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300",
    color: "#7c3aed",
  },
  emerald: {
    well: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
    color: "#059669",
  },
  amber: {
    well: "bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300",
    color: "#d97706",
  },
  rose: {
    well: "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300",
    color: "#e11d48",
  },
  slate: {
    well: "bg-slate-100 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300",
    color: "#64748b",
  },
};

export const DASH_ACCENT: Record<KPIAccent, { well: string; color: string }> = {
  ...BASE_ACCENT,
  sky: BASE_ACCENT.indigo,
  teal: BASE_ACCENT.emerald,
};

// ─── Sparkline ───────────────────────────────────────────────────────────────
export function Sparkline({ data, color, id }: { data: number[]; color: string; id: string }) {
  const points = useMemo(() => data.map((v, i) => ({ i, v })), [data]);
  return (
    <ResponsiveContainer width="100%" height={36}>
      <AreaChart data={points} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <YAxis hide domain={["dataMin - 2", "dataMax + 2"]} />
        <Area
          type="monotone"
          dataKey="v"
          stroke={color}
          strokeWidth={2}
          fill={`url(#${id})`}
          dot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ─── Delta pill ──────────────────────────────────────────────────────────────
export function DeltaPill({
  delta,
  trend,
  good,
}: {
  delta: string;
  trend: "up" | "down";
  /** Whether this direction is good news for the business (not the same as "up"). */
  good: boolean;
}) {
  const Arrow = trend === "up" ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
        good
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
          : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
      )}
    >
      <Arrow className="h-3 w-3" />
      {delta}
    </span>
  );
}

// ─── KPI Card ────────────────────────────────────────────────────────────────
interface KPICardProps {
  label: string;
  value: string;
  /** Delta text, e.g. "+3", "12%". Rendered as a pill when `changeType` is up/down. */
  change?: string;
  changeType?: "up" | "down" | "neutral";
  /** Override colour of the delta pill when "up" is bad news (e.g. overdue tasks). */
  changeGood?: boolean;
  /** Lucide icon element. Always provide one — it lives in the tinted well top-right. */
  icon?: React.ReactNode;
  /** Muted helper text next to the delta, e.g. "42 checked in". */
  subtext?: string;
  /** Optional trend line along the bottom edge of the card. */
  spark?: number[];
  children?: React.ReactNode;
  accent?: KPIAccent;
  /**
   * `dark` = the hero's slate→indigo gradient on a compact card (frosted icon well, white text).
   * Use it for pages that skip the hero banner but still want the Dooura header theme.
   */
  surface?: "default" | "dark";
  className?: string;
  /** Makes the whole tile a button. */
  onClick?: () => void;
}

/** Icon-well tint on the dark surface (translucent so it reads on the gradient). */
const DARK_WELL: Record<KPIAccent, string> = {
  indigo: "bg-indigo-400/20 text-indigo-200",
  violet: "bg-violet-400/20 text-violet-200",
  emerald: "bg-emerald-400/20 text-emerald-200",
  amber: "bg-amber-400/20 text-amber-200",
  rose: "bg-rose-400/20 text-rose-200",
  slate: "bg-white/15 text-slate-200",
  sky: "bg-indigo-400/20 text-indigo-200",
  teal: "bg-emerald-400/20 text-emerald-200",
};

export const KPICard = ({
  label,
  value,
  change,
  changeType,
  changeGood,
  icon,
  subtext,
  spark,
  children,
  accent = "indigo",
  surface = "default",
  className,
  onClick,
}: KPICardProps) => {
  const tone = DASH_ACCENT[accent];
  const sparkId = React.useId().replace(/:/g, "");
  const directional = changeType === "up" || changeType === "down";
  const dark = surface === "dark";
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        dark
          ? "relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 text-white shadow-[0_8px_30px_-12px_rgba(15,23,42,0.6)]"
          : DASHBOARD_CARD,
        "group flex w-full flex-col gap-2 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
        onClick && "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        className
      )}
    >
      {dark ? (
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-white/10 blur-2xl"
        />
      ) : null}
      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={cn(DASH_TYPE.label, dark && "text-slate-300")}>{label}</p>
          <p
            className={cn(
              "mt-1.5 text-3xl font-semibold tabular-nums tracking-tight",
              dark ? "text-white" : "text-foreground"
            )}
          >
            {value}
          </p>
        </div>
        {icon ? (
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl [&>svg]:h-[18px] [&>svg]:w-[18px]",
              dark ? cn(DARK_WELL[accent], "backdrop-blur") : tone.well
            )}
          >
            {icon}
          </div>
        ) : null}
      </div>
      {change || subtext ? (
        <div className="relative flex flex-wrap items-center gap-2">
          {change && directional ? (
            <DeltaPill delta={change} trend={changeType as "up" | "down"} good={changeGood ?? changeType === "up"} />
          ) : change ? (
            <span className={cn("text-[11px] font-semibold", dark ? "text-slate-300" : "text-muted-foreground")}>
              {change}
            </span>
          ) : null}
          {subtext ? (
            <span className={cn("truncate text-[12px]", dark ? "text-slate-300" : "text-muted-foreground")}>
              {subtext}
            </span>
          ) : null}
        </div>
      ) : null}
      {children}
      {spark ? (
        <div className="-mx-1 -mb-1.5">
          <Sparkline data={spark} color={tone.color} id={`spark-${sparkId}`} />
        </div>
      ) : null}
    </Tag>
  );
};

// ─── Progress Bar ────────────────────────────────────────────────────────────
interface ProgressBarProps {
  value: number;
  height?: number;
  showLabel?: boolean;
  color?: string;
  className?: string;
}
export const ProgressBar = ({ value, height = 4, showLabel = false, color, className = "" }: ProgressBarProps) => {
  const clamped = Math.min(100, Math.max(0, value));
  const barColor =
    color ||
    (clamped >= 100 ? "#059669" : clamped > 60 ? "#4F46E5" : clamped > 30 ? "#D97706" : "#E11D48");
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div
        className="flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
        style={{ height }}
      >
        <div
          style={{
            width: `${clamped}%`,
            height: "100%",
            background: barColor,
            borderRadius: height / 2,
            transition: "width 0.5s ease",
          }}
        />
      </div>
      {showLabel && (
        <span className="min-w-[30px] text-right text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
          {value}%
        </span>
      )}
    </div>
  );
};

// â”€â”€â”€ Avatar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
interface AvatarCircleProps {
  initials: string;
  size?: number;
  colorClass?: string;
}
export const AvatarCircle = ({
  initials,
  size = 28,
  colorClass = "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
}: AvatarCircleProps) => (
  <div
    className={`flex flex-shrink-0 items-center justify-center rounded-full font-bold ring-2 ring-white dark:ring-card ${colorClass}`}
    style={{ width: size, height: size, fontSize: size * 0.35 }}
  >
    {initials}
  </div>
);

// â”€â”€â”€ Status Badge â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const STATUS_MAP: Record<string, { bg: string; text: string; dot: string }> = {
  active: {
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  working: {
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  "in-progress": {
    bg: "bg-indigo-50 dark:bg-indigo-950/40",
    text: "text-indigo-700 dark:text-indigo-300",
    dot: "bg-indigo-500",
  },
  paused: {
    bg: "bg-amber-50 dark:bg-amber-950/40",
    text: "text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  todo: {
    bg: "bg-slate-100 dark:bg-white/10",
    text: "text-slate-600 dark:text-slate-300",
    dot: "bg-slate-400",
  },
  review: {
    bg: "bg-violet-50 dark:bg-violet-950/40",
    text: "text-violet-700 dark:text-violet-300",
    dot: "bg-violet-500",
  },
  delayed: {
    bg: "bg-rose-50 dark:bg-rose-950/40",
    text: "text-rose-700 dark:text-rose-300",
    dot: "bg-rose-500",
  },
  blocked: {
    bg: "bg-rose-50 dark:bg-rose-950/40",
    text: "text-rose-700 dark:text-rose-300",
    dot: "bg-rose-500",
  },
  complete: {
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  "on-hold": {
    bg: "bg-amber-50 dark:bg-amber-950/40",
    text: "text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  high: {
    bg: "bg-rose-50 dark:bg-rose-950/40",
    text: "text-rose-700 dark:text-rose-300",
    dot: "bg-rose-500",
  },
  critical: {
    bg: "bg-rose-100 dark:bg-rose-950/50",
    text: "text-rose-800 dark:text-rose-300",
    dot: "bg-rose-600",
  },
  medium: {
    bg: "bg-amber-50 dark:bg-amber-950/40",
    text: "text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  low: {
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
};
const STATUS_LABELS: Record<string, string> = {
  "in-progress": "In Progress", "on-hold": "On Hold", "complete": "Complete",
  working: "Working",
};
export const StatusBadge = ({ status }: { status: string }) => {
  const s = STATUS_MAP[status] || {
    bg: "bg-slate-100 dark:bg-white/10",
    text: "text-slate-600 dark:text-slate-300",
    dot: "bg-slate-400",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${s.bg} ${s.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {STATUS_LABELS[status] || status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
};

// ─── Panel ───────────────────────────────────────────────────────────────────
export const Panel = ({
  children,
  className = "",
  accent: _accent,
}: {
  children: React.ReactNode;
  className?: string;
  /** @deprecated Kept for call-site compatibility — panels are uniform white cards now. */
  accent?: "sky" | "teal" | "amber" | "emerald" | "slate" | "rose";
}) => (
  <div
    className={cn(
      "overflow-hidden rounded-2xl border border-border/60 bg-card p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_-8px_rgba(15,23,42,0.06)]",
      className
    )}
  >
    {children}
  </div>
);

export const PanelBody = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => <div className={cn("p-4", className)}>{children}</div>;

// ─── Section Header ──────────────────────────────────────────────────────────
interface SectionHeaderProps {
  title: string;
  description?: string;
  count?: number;
  action?: () => void;
  actionLabel?: string;
  icon?: React.ReactNode;
  /** Edge-to-edge card header (use with Panel className="p-0"). */
  flush?: boolean;
  /** Right-aligned controls (filters, view toggles, buttons). */
  actions?: React.ReactNode;
}
export const SectionHeader = ({
  title,
  description,
  count,
  action,
  actionLabel,
  icon,
  flush = false,
  actions,
}: SectionHeaderProps) => (
  <div
    className={cn(
      "flex flex-wrap items-center justify-between gap-3",
      flush ? "mb-0 border-b border-border/40 px-4 py-3" : "mb-3"
    )}
  >
    <div className="min-w-0">
      <div className="flex items-center gap-2.5">
        {icon ? (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-indigo-200/70 bg-indigo-50 text-indigo-600 dark:border-indigo-800/40 dark:bg-indigo-950/50 dark:text-indigo-300">
            {icon}
          </div>
        ) : null}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold tracking-tight text-foreground">
              {title}
            </span>
            {count !== undefined && (
              <span className="rounded-md border border-indigo-100 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:border-indigo-800/40 dark:bg-indigo-950/50 dark:text-indigo-300">
                {count}
              </span>
            )}
          </div>
          {description ? (
            <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>
    </div>
    {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    {actionLabel ? (
      <button
        type="button"
        onClick={action}
        className="shrink-0 text-xs font-semibold text-indigo-700 hover:text-indigo-800 dark:text-indigo-300 dark:hover:text-indigo-200"
      >
        {actionLabel}
      </button>
    ) : null}
  </div>
);

// ─── DashPanel (the standard card: flush icon header + padded body) ──────────
/**
 * The one way to build a dashboard card. Mirrors the Overview tab:
 * `Panel p-0` → flush `SectionHeader` (icon well, title, count, description) → padded body.
 * Always pass an `icon`.
 */
export const DashPanel = ({
  children,
  className,
  bodyClassName,
  ...header
}: SectionHeaderProps & {
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) => (
  <Panel className={cn("flex flex-col p-0", className)}>
    <SectionHeader flush {...header} />
    <div className={cn("p-4", bodyClassName)}>{children}</div>
  </Panel>
);

// ─── Empty / loading placeholder ─────────────────────────────────────────────
/** Neutral dashed placeholder used for every loading / empty state. No per-section tints. */
export const EmptyState = ({
  label,
  loading = false,
  className,
}: {
  label: string;
  loading?: boolean;
  className?: string;
}) => (
  <div
    role={loading ? "status" : undefined}
    aria-label={loading ? label : undefined}
    className={cn(
      "flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 py-6 text-center text-[12px] text-muted-foreground",
      className
    )}
  >
    {loading ? (
      <div aria-hidden className="flex w-full max-w-xs flex-col items-stretch gap-2">
        <Skeleton className="h-3 w-2/3" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    ) : (
      label
    )}
  </div>
);

// â”€â”€â”€ Mini Table â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
interface Column<T> {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
  render?: (row: T) => React.ReactNode;
}
interface MiniTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  onRowClick?: (row: T) => void;
}
export function MiniTable<T extends object>({ columns, rows, onRowClick }: MiniTableProps<T>) {
  return (
    <div className="overflow-auto -mx-1">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr>
            {columns.map((col, i) => (
              <th
                key={i}
                className={`sticky top-0 border-b border-indigo-100 bg-indigo-50 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-800 whitespace-nowrap first:rounded-tl-lg last:rounded-tr-lg dark:border-indigo-900/40 dark:bg-indigo-950/55 dark:text-indigo-200 ${col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={i}
              onClick={() => onRowClick?.(row)}
              className={`border-b border-border/40 last:border-0 ${onRowClick ? "cursor-pointer hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30" : "hover:bg-muted/40"} transition-colors`}
            >
              {columns.map((col, j) => (
                <td
                  key={j}
                  className={`px-3 py-2.5 text-foreground whitespace-nowrap ${col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"}`}
                >
                  {col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// â”€â”€â”€ Tab Button â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
interface TabButtonProps {
  active: boolean;
  label: string;
  count?: number;
  onClick: () => void;
}
export const TabButton = ({ active, label, count, onClick }: TabButtonProps) => (
  <button
    onClick={onClick}
    className={cn(
      "px-2.5 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors",
      active
        ? "border-indigo-300 bg-indigo-50 text-indigo-800 shadow-sm dark:border-indigo-700/50 dark:bg-indigo-950/50 dark:text-indigo-300"
        : "border-border bg-card text-muted-foreground hover:border-border hover:text-foreground"
    )}
  >
    {label}
    {count !== undefined && (
      <span
        className={cn(
          "min-w-[14px] rounded px-1 py-0.5 text-center text-[9px] font-bold",
          active ? "bg-indigo-600 text-white" : "bg-muted text-muted-foreground"
        )}
      >
        {count}
      </span>
    )}
  </button>
);

// â”€â”€â”€ Due Date Badge â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export const DueDateBadge = ({ dateStr }: { dateStr: string }) => {
  const info = getDueDateInfo(dateStr);
  return (
    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap ${info.colorClass} ${info.bgClass} border`}>
      {fmtDate(dateStr)} · {info.label}
    </span>
  );
};

// â”€â”€â”€ Simple Donut Chart (SVG) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export const DonutChart = ({ value, size = 60, strokeWidth = 5, color = "#4F46E5" }: {
  value: number; size?: number; strokeWidth?: number; color?: string;
}) => {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (value / 100) * circ;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={strokeWidth} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={strokeWidth} strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center font-bold text-foreground" style={{ fontSize: size * 0.22 }}>
        {value}%
      </div>
    </div>
  );
};

// â”€â”€â”€ Simple Bar Chart â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export const SimpleBarChart = ({ data, height = 120 }: {
  data: { label: string; value: number; color?: string }[]; height?: number;
}) => {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div className="flex items-end gap-1 px-1" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1">
          <span className="text-[8px] text-muted-foreground font-semibold">{d.value > 999 ? `${(d.value / 1000).toFixed(0)}K` : d.value}</span>
          <div
            className="w-full max-w-[28px] rounded-t"
            style={{
              height: `${(d.value / max) * (height - 32)}px`,
              background: d.color || "#4F46E5",
              minHeight: 3,
              transition: "height 0.4s ease",
            }}
          />
          <span className="text-[8px] text-muted-foreground">{d.label}</span>
        </div>
      ))}
    </div>
  );
};

// â”€â”€â”€ Gantt Chart â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export const GanttChart = ({ tasks }: { tasks: Array<{ id: string; title: string; startDate: string; dueDate: string; status: string; progress: number }> }) => {
  if (!tasks.length) return <div className="p-5 text-center text-xs text-muted-foreground">No tasks to display</div>;
  const startDates = tasks.map(t => new Date(t.startDate).getTime());
  const endDates = tasks.map(t => new Date(t.dueDate).getTime());
  const minDate = Math.min(...startDates);
  const maxDate = Math.max(...endDates);
  const range = maxDate - minDate || 1;
  const TODAY_DATE = new Date();
  const todayPos = ((TODAY_DATE.getTime() - minDate) / range) * 100;

  const months: { label: string; pos: number }[] = [];
  const d = new Date(minDate);
  d.setDate(1);
  while (d.getTime() <= maxDate + 30 * 86400000) {
    months.push({ label: d.toLocaleString("en", { month: "short", year: "2-digit" }), pos: ((d.getTime() - minDate) / range) * 100 });
    d.setMonth(d.getMonth() + 1);
  }

  const clrMap: Record<string, string> = { delayed: "#ef4444", blocked: "#ef4444", complete: "#22c55e", paused: "#f97316", review: "#a855f7" };
  const getClr = (s: string) => clrMap[s] || "#4F46E5";

  return (
    <div className="overflow-auto">
      <div style={{ minWidth: 620 }}>
        <div className="flex border-b border-border mb-0.5">
          <div className="w-44 flex-shrink-0 px-2 py-1 text-[9px] font-semibold text-muted-foreground uppercase">Task</div>
          <div className="flex-1 relative h-6">
            {months.map((m, i) => (
              <span key={i} className="absolute text-[8px] text-muted-foreground font-semibold top-1" style={{ left: `${Math.max(0, Math.min(95, m.pos))}%` }}>{m.label}</span>
            ))}
          </div>
        </div>
        {tasks.map(task => {
          const start = ((new Date(task.startDate).getTime() - minDate) / range) * 100;
          const width = ((new Date(task.dueDate).getTime() - new Date(task.startDate).getTime()) / range) * 100;
          const clr = getClr(task.status);
          return (
            <div key={task.id} className="flex items-center border-b border-border min-h-[30px]">
              <div className="w-44 flex-shrink-0 px-2 py-1 flex items-center gap-1 overflow-hidden">
                <span className="text-[9px] font-mono text-muted-foreground">{task.id}</span>
                <span className="text-[10px] text-foreground truncate">{task.title.length > 18 ? task.title.slice(0, 18) + "â€¦" : task.title}</span>
              </div>
              <div className="flex-1 relative h-8">
                {todayPos > 0 && todayPos < 100 && (
                  <div className="absolute top-0 bottom-0 w-px bg-red-400 opacity-40 z-10" style={{ left: `${todayPos}%` }} />
                )}
                <div className="absolute top-1.5 h-5 rounded border" style={{ left: `${start}%`, width: `${Math.max(width, 0.5)}%`, background: `${clr}25`, borderColor: `${clr}50` }}>
                  <div style={{ width: `${task.progress}%`, height: "100%", background: clr, borderRadius: 2, opacity: 0.7 }} />
                  <span className="absolute right-1 top-0.5 text-[8px] font-bold" style={{ color: clr }}>{task.progress}%</span>
                </div>
              </div>
            </div>
          );
        })}
        <div className="flex gap-3 px-2 py-1.5 mt-1">
          {[{ c: "#4F46E5", l: "Active" }, { c: "#D97706", l: "Paused" }, { c: "#E11D48", l: "Delayed" }, { c: "#059669", l: "Done" }].map(x => (
            <span key={x.l} className="flex items-center gap-1 text-[8px] text-muted-foreground">
              <span className="w-2.5 h-1.5 rounded inline-block opacity-50" style={{ background: x.c }} />{x.l}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
