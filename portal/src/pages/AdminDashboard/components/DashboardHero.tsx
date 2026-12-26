import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Shared page header for every admin dashboard tab.
 * Gradient banner + chips + title/subtitle, with a slot for actions on the right.
 * Each dashboard gets its own tint so the tabs feel related but are easy to tell apart.
 */
export type HeroVariant = "indigo" | "violet" | "slate" | "emerald" | "amber";

const VARIANT: Record<HeroVariant, { bg: string; shadow: string; sub: string; glow: string }> = {
  indigo: {
    bg: "from-indigo-600 via-indigo-600 to-violet-600",
    shadow: "shadow-[0_8px_30px_-12px_rgba(79,70,229,0.55)]",
    sub: "text-indigo-100",
    glow: "bg-violet-400/20",
  },
  violet: {
    bg: "from-violet-600 via-violet-600 to-indigo-600",
    shadow: "shadow-[0_8px_30px_-12px_rgba(124,58,237,0.55)]",
    sub: "text-violet-100",
    glow: "bg-indigo-400/20",
  },
  slate: {
    bg: "from-slate-900 via-slate-800 to-indigo-900",
    shadow: "shadow-[0_8px_30px_-12px_rgba(15,23,42,0.6)]",
    sub: "text-slate-300",
    glow: "bg-indigo-400/20",
  },
  emerald: {
    bg: "from-emerald-600 via-emerald-600 to-teal-600",
    shadow: "shadow-[0_8px_30px_-12px_rgba(5,150,105,0.5)]",
    sub: "text-emerald-100",
    glow: "bg-teal-300/20",
  },
  amber: {
    bg: "from-amber-500 via-amber-500 to-orange-500",
    shadow: "shadow-[0_8px_30px_-12px_rgba(217,119,6,0.5)]",
    sub: "text-amber-50",
    glow: "bg-orange-300/20",
  },
};

/** Frosted pill for date / status chips inside the hero. */
export function HeroChip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur",
        className
      )}
    >
      {children}
    </span>
  );
}

/** Primary (white) / secondary (frosted) buttons that sit well on the gradient. */
export function HeroButton({
  children,
  onClick,
  variant = "solid",
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "solid" | "ghost";
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:cursor-not-allowed disabled:opacity-60",
        variant === "solid"
          ? "bg-white text-slate-900 shadow-sm hover:bg-white/90"
          : "bg-white/15 text-white backdrop-blur hover:bg-white/25"
      )}
    >
      {children}
    </button>
  );
}

interface DashboardHeroProps {
  title: ReactNode;
  subtitle?: ReactNode;
  chips?: ReactNode;
  /** Right-hand area: range switch, pickers, buttons… */
  actions?: ReactNode;
  variant?: HeroVariant;
  className?: string;
}

export function DashboardHero({
  title,
  subtitle,
  chips,
  actions,
  variant = "slate",
  className,
}: DashboardHeroProps) {
  const v = VARIANT[variant];
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className={cn(
        "relative overflow-hidden rounded-3xl bg-gradient-to-br p-5 text-white sm:p-6",
        v.bg,
        v.shadow,
        className
      )}
    >
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
      <div aria-hidden className={cn("pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full blur-3xl", v.glow)} />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          {chips ? <div className="flex flex-wrap items-center gap-2">{chips}</div> : null}
          <h1 className={cn("text-2xl font-semibold tracking-tight sm:text-[28px]", chips && "mt-3")}>{title}</h1>
          {subtitle ? <p className={cn("mt-1 max-w-xl text-sm", v.sub)}>{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-col items-start gap-3 lg:items-end">{actions}</div> : null}
      </div>
    </motion.section>
  );
}

export default DashboardHero;
