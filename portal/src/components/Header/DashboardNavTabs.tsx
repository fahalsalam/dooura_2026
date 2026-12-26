import { useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  DASHBOARD_TABS,
  VALID_DASH_KEYS,
  type DashKey,
} from "@/pages/AdminDashboard/dashboardTabs";
import { useDashboardAccess } from "@/pages/AdminDashboard/useDashboardAccess";

/**
 * Admin dashboard sub-view tabs, rendered in the top nav bar (moved here from the
 * dashboard body to save vertical space). Reads/writes the `?view=` param so it
 * stays in sync with the sidebar Dashboard submenu and the page content.
 */
export function DashboardNavTabs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { visibleKeys } = useDashboardAccess();
  const viewParam = searchParams.get("view") as DashKey | null;
  const activeKey: DashKey =
    viewParam &&
    VALID_DASH_KEYS.includes(viewParam) &&
    viewParam !== "employee" &&
    visibleKeys.includes(viewParam)
      ? viewParam
      : visibleKeys[0] ?? "team";

  // Only render tabs this role may open (Employee personal view is Overview).
  const tabs = DASHBOARD_TABS.filter((t) => visibleKeys.includes(t.key));

  return (
    <div className="flex items-center gap-0.5 overflow-x-auto scrollbar-hide">
      {tabs.map(({ key, label, icon: Icon }) => {
        const isActive = activeKey === key;
        return (
          <button
            key={key}
            onClick={() => setSearchParams({ view: key }, { replace: true })}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors",
              isActive
                ? "bg-sidebar-primary/10 text-sidebar-primary"
                : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4",
                isActive ? "text-sidebar-primary" : "text-muted-foreground"
              )}
            />
            {label}
          </button>
        );
      })}
    </div>
  );
}

export default DashboardNavTabs;
