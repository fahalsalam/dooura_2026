import { Fragment } from "react";
import { Check } from "lucide-react";
import { tableHeadHighlightClass } from "@/components/ui/table";

import {
  PERMISSION_SECTIONS,
  PERMISSION_ACTIONS,
  defaultActionFlags,
  type PermissionAction,
} from "@/constants/permissionRoutes";
import type { PagePermissionMap } from "@/types/role";

type Props = {
  permission: PagePermissionMap;
  setPermission: React.Dispatch<React.SetStateAction<PagePermissionMap>>;
  /** Built-in Admin role: every box stays on and cannot be toggled. */
  readOnly?: boolean;
  // Kept for call-site compatibility with the previous editor; unused by the matrix.
  openPages?: string[];
  setOpenPages?: React.Dispatch<React.SetStateAction<string[]>>;
};

/**
 * Action columns mirror the VRILIX CRM permission matrix: a colored short-code
 * badge per action, checkbox cells per module. Full class strings are written
 * literally so Tailwind's JIT keeps them.
 */
const ACTIONS: {
  id: PermissionAction;
  label: string;
  short: string;
  activeClass: string;
}[] = [
  { id: "view", label: "View", short: "V", activeClass: "bg-emerald-500/80 border-emerald-500" },
  { id: "create", label: "Create", short: "C", activeClass: "bg-indigo-500/80 border-indigo-500" },
  { id: "edit", label: "Edit", short: "E", activeClass: "bg-amber-500/80 border-amber-500" },
  { id: "delete", label: "Delete", short: "D", activeClass: "bg-rose-500/80 border-rose-500" },
];

export function RolePermissionsEditor({ permission, setPermission, readOnly = false }: Props) {
  const allPageIds = PERMISSION_SECTIONS.flatMap((s) =>
    s.pages.map((p) => p.pageId)
  );
  // Reports are read-only: only the "View" permission applies to them.
  const isReportPage = (pageId: string) => pageId.startsWith("report:");
  const totalPossible = allPageIds.reduce(
    (sum, id) => sum + (isReportPage(id) ? 1 : ACTIONS.length),
    0
  );
  const enabled = allPageIds.reduce((sum, id) => {
    const f = permission[id] ?? defaultActionFlags();
    if (isReportPage(id)) return sum + (f.view ? 1 : 0);
    return sum + PERMISSION_ACTIONS.filter((a) => f[a]).length;
  }, 0);
  const pct = totalPossible ? (enabled / totalPossible) * 100 : 0;

  const togglePerm = (pageId: string, action: PermissionAction) => {
    setPermission((prev) => {
      const next = { ...prev };
      const current = next[pageId] ?? defaultActionFlags();
      next[pageId] = { ...current, [action]: !current[action] };
      return next;
    });
  };

  const setAllForModule = (pageId: string, on: boolean) => {
    setPermission((prev) => ({
      ...prev,
      [pageId]: { create: on, view: on, edit: on, delete: on },
    }));
  };

  return (
    <div className="space-y-5">
      {/* Permission progress indicator */}
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="font-medium tabular-nums">
          {enabled} / {totalPossible} permissions enabled
        </span>
        <div className="h-2 max-w-[240px] flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Matrix table — the column header stays pinned while the rows scroll. */}
      <div className="max-h-[60vh] overflow-auto rounded-2xl border border-border/60 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className={`sticky top-0 z-20 min-w-[220px] px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-wider ${tableHeadHighlightClass}`}>
                Module
              </th>
              {ACTIONS.map((a) => (
                <th key={a.id} className={`sticky top-0 z-20 w-20 px-3 py-2.5 text-center ${tableHeadHighlightClass}`}>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider">
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-sm text-[9px] font-bold text-white ${a.activeClass}`}
                    >
                      {a.short}
                    </span>
                    {a.label}
                  </span>
                </th>
              ))}
              <th className={`sticky top-0 z-20 w-20 px-3 py-2.5 text-center text-[10px] font-semibold uppercase tracking-wider ${tableHeadHighlightClass}`}>
                All
              </th>
            </tr>
          </thead>
          <tbody>
            {PERMISSION_SECTIONS.map((section) => (
              <Fragment key={section.id}>
                <tr>
                  <td
                    colSpan={ACTIONS.length + 2}
                    className="border-y border-primary/20 bg-primary/10 px-4 py-2"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
                      {section.title}
                    </span>
                  </td>
                </tr>
                {section.pages.map((mod, mIdx) => {
                  const flags = permission[mod.pageId] ?? defaultActionFlags();
                  const reportRow = isReportPage(mod.pageId);
                  // A report is "all on" when its only applicable action (View) is set.
                  const allOn = reportRow
                    ? flags.view
                    : PERMISSION_ACTIONS.every((a) => flags[a]);
                  return (
                    <tr
                      key={mod.pageId}
                      className={`border-t transition-colors hover:bg-muted/10 ${
                        mIdx % 2 ? "bg-muted/5" : ""
                      }`}
                    >
                      <td className="px-4 py-2.5">
                        <span className="text-sm font-medium">{mod.title}</span>
                        {mod.hint && (
                          <span className="ml-2 hidden text-[10px] text-muted-foreground lg:inline">
                            {mod.hint}
                          </span>
                        )}
                      </td>
                      {ACTIONS.map((a) => {
                        const checked = flags[a.id];
                        // Reports are read-only — only the View action is available;
                        // Create/Edit/Delete show a muted dash and aren't togglable.
                        if (reportRow && a.id !== "view") {
                          return (
                            <td key={a.id} className="px-3 py-2.5 text-center">
                              <span className="text-xs text-muted-foreground/30">—</span>
                            </td>
                          );
                        }
                        const boxClass = `flex h-5 w-5 items-center justify-center rounded border-2 ${
                          checked
                            ? `${a.activeClass} text-white`
                            : "border-muted-foreground/30 hover:border-primary/50"
                        }`;
                        return (
                          <td key={a.id} className="px-3 py-2.5 text-center">
                            <div className="flex justify-center">
                              {readOnly ? (
                                <span
                                  aria-label={`${a.label} ${mod.title}`}
                                  className={`${boxClass} cursor-default`}
                                >
                                  {checked && <Check className="h-3 w-3" />}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => togglePerm(mod.pageId, a.id)}
                                  aria-label={`${a.label} ${mod.title}`}
                                  aria-pressed={checked}
                                  className={`${boxClass} cursor-pointer transition-all`}
                                >
                                  {checked && <Check className="h-3 w-3" />}
                                </button>
                              )}
                            </div>
                          </td>
                        );
                      })}
                      <td className="px-3 py-2.5 text-center">
                        {readOnly ? (
                          <span className="text-[10px] font-semibold text-primary">
                            On
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              reportRow
                                ? togglePerm(mod.pageId, "view")
                                : setAllForModule(mod.pageId, !allOn)
                            }
                            className={`text-[10px] font-medium transition-colors ${
                              allOn
                                ? "text-primary hover:text-primary/80"
                                : "text-primary/70 hover:text-primary"
                            }`}
                          >
                            {reportRow
                              ? allOn
                                ? "Clear"
                                : "View"
                              : allOn
                                ? "Clear"
                                : "Select all"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
