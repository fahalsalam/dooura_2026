import { Building2, User, Users, BarChart2, Wallet, TrendingUp, Settings } from "lucide-react";

/**
 * Admin dashboard sub-views. Shared between the dashboard page (which renders the
 * matching body per `?view=`) and the top nav bar tab switcher (moved out of the
 * page body to reclaim vertical space).
 */
export const DASHBOARD_TABS = [
  { key: "company",    label: "Overview",        icon: Building2,  color: "text-indigo-500" },
  { key: "employee",   label: "Employee",        icon: User,       color: "text-indigo-500" },
  { key: "team",       label: "Team Manager",    icon: Users,      color: "text-violet-500" },
  { key: "project",    label: "Project Manager", icon: BarChart2,  color: "text-indigo-600" },
  { key: "finance",    label: "Finance",         icon: Wallet,     color: "text-emerald-500" },
  { key: "management", label: "Management",      icon: TrendingUp, color: "text-amber-500" },
  { key: "admin",      label: "Admin / System",  icon: Settings,   color: "text-rose-500" },
] as const;

export type DashKey = (typeof DASHBOARD_TABS)[number]["key"];

export const VALID_DASH_KEYS = DASHBOARD_TABS.map((d) => d.key) as DashKey[];
