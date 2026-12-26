/**
 * Permission modules aligned with the admin sidebar (stable pageId keys for the API).
 * Dashboard section lists every dashboard view under Admin → Dashboard in the sidebar.
 */

import { REPORTS, CATEGORY_ORDER, reportPermId } from "@/constants/reportsCatalog";

export type PermissionPageItem = {
  pageId: string;
  title: string;
  hint?: string;
};

export type PermissionSection = {
  id: string;
  title: string;
  description?: string;
  pages: PermissionPageItem[];
};

/** Dashboard views: matches `AppSidebar` admin Dashboard children + default route */
export const DASHBOARD_PERMISSION_PAGES: PermissionPageItem[] = [
  {
    pageId: "admindashboard",
    title: "Overview",
    hint: "Default admin dashboard (/app/admin)",
  },
  {
    pageId: "dash-company",
    title: "Company overview",
    hint: "Admin company snapshot",
  },
  {
    pageId: "dash-employee",
    title: "Employee",
    hint: "Employee workspace view",
  },
  {
    pageId: "dash-team",
    title: "Team Manager",
    hint: "Team manager dashboard",
  },
  {
    pageId: "dash-project",
    title: "Project Manager",
    hint: "Project manager dashboard",
  },
  {
    pageId: "dash-finance",
    title: "Finance",
    hint: "Finance dashboard",
  },
  {
    pageId: "dash-management",
    title: "Management",
    hint: "Management dashboard",
  },
  {
    pageId: "dash-admin",
    title: "Admin / System",
    hint: "System admin dashboard",
  },
];

export const OTHER_SIDEBAR_PERMISSION_PAGES: PermissionPageItem[] = [
  {
    pageId: "taskmanagement",
    title: "Tasks",
    hint: "Task management",
  },
  {
    pageId: "projectmanagement",
    title: "Projects",
    hint: "Project management",
  },
  {
    pageId: "employees",
    title: "Employees",
    hint: "Employee directory and reports",
  },
  {
    pageId: "productivity",
    title: "Productivity",
    hint: "Productivity analytics",
  },
  {
    pageId: "settings",
    title: "Settings · Monitoring",
    hint: "Screenshot / recording preferences",
  },
  {
    pageId: "roles",
    title: "Settings · Roles",
    hint: "Role definitions and permissions",
  },
  {
    pageId: "settingsforms",
    title: "Settings · Forms",
    hint: "Company-wide project form templates",
  },
];

/**
 * Reports permission pages — ONE row per report, grouped into a section per
 * category (mirrors the Dashboard "one row per view" pattern). Built from the
 * shared reports catalog so a new report gets a permission row automatically.
 */
export const REPORT_PERMISSION_SECTIONS: PermissionSection[] = CATEGORY_ORDER
  .map((category) => {
    const pages = REPORTS.filter((r) => r.category === category && !r.adminOnly).map((r) => ({
      pageId: reportPermId(r.id),
      title: r.title,
    }));
    return {
      id: `reports-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      title: `Reports · ${category}`,
      pages,
    };
  })
  .filter((s) => s.pages.length > 0);

export const PERMISSION_SECTIONS: PermissionSection[] = [
  {
    id: "dashboard",
    title: "Dashboard",
    description:
      "Each row matches a dashboard under Admin → Dashboard in the sidebar. Set actions per view.",
    pages: DASHBOARD_PERMISSION_PAGES,
  },
  {
    id: "modules",
    title: "Other sidebar modules",
    description: "Tasks, Projects, Employees, Productivity, and Settings.",
    pages: OTHER_SIDEBAR_PERMISSION_PAGES,
  },
  ...REPORT_PERMISSION_SECTIONS,
];

/** Flat list for initializing permission state */
export function getAllPermissionPageIds(): string[] {
  return PERMISSION_SECTIONS.flatMap((s) => s.pages.map((p) => p.pageId));
}

/** @deprecated Use PERMISSION_SECTIONS — kept as alias for flat iteration if needed */
export const PERMISSION_PAGES: PermissionPageItem[] =
  PERMISSION_SECTIONS.flatMap((s) => s.pages);

export const PERMISSION_ACTIONS = ["create", "view", "edit", "delete"] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export const defaultActionFlags = (): Record<PermissionAction, boolean> => ({
  create: false,
  view: false,
  edit: false,
  delete: false,
});
