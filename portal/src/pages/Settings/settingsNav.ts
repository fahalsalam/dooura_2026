import { Users, FileText, Palette, FolderTree, type LucideIcon } from "lucide-react";

export interface SettingsNavItem {
  id: string;
  label: string;
  /** Sub-path under /app/settings. Empty string = index (monitoring). */
  path: string;
}

export interface SettingsNavSection {
  title: string;
  icon: LucideIcon;
  /** Soft icon-well classes for the section label. */
  well: string;
  items: SettingsNavItem[];
}

/**
 * Settings sub-nav for Dooura — grouped like the CRM/ERP settings shell.
 * Each item routes under /app/settings and renders in the shell's right pane.
 */
export const SETTINGS_NAV: SettingsNavSection[] = [
  // Organization comes first: the company record is the tenant-wide setting
  // everything else hangs off, so it reads top-down from broadest to narrowest.
  {
    title: "Organization",
    icon: Palette,
    well: "bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300",
    items: [
      { id: "company", label: "Company Profile", path: "company" },
      { id: "branding", label: "Branding", path: "branding" },
    ],
  },
  {
    title: "Users & Access",
    icon: Users,
    well: "bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300",
    items: [
      { id: "roles", label: "Roles & Permissions", path: "roles" },
      { id: "departments", label: "Departments", path: "departments" },
      { id: "agents", label: "Agents & Devices", path: "agents" },
    ],
  },
  {
    title: "Projects",
    icon: FolderTree,
    well: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
    items: [
      { id: "project-categories", label: "Project Categories", path: "project-categories" },
      { id: "sites", label: "Sites", path: "sites" },
    ],
  },
  {
    title: "Forms",
    icon: FileText,
    well: "bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300",
    items: [{ id: "forms", label: "Company Forms", path: "forms" }],
  },
];
