import { NavLink, Outlet } from "react-router-dom";
import { Settings as SettingsIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { SETTINGS_NAV } from "./settingsNav";

/**
 * Two-pane settings shell: a grouped left sub-nav and the selected page on the right.
 */
export default function SettingsLayout() {
  return (
    <div className="flex h-full min-h-0 overflow-hidden bg-background text-foreground">
      <aside className="w-[260px] shrink-0 overflow-y-auto border-r border-border/60 bg-card">
        <div className="sticky top-0 z-10 border-b border-border/60 bg-card px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
              <SettingsIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold tracking-tight text-foreground">Settings</p>
              <p className="text-[12px] text-muted-foreground">Company setup</p>
            </div>
          </div>
        </div>

        <nav className="space-y-5 px-3 py-4">
          {SETTINGS_NAV.map((section) => {
            const Icon = section.icon;
            return (
              <div key={section.title}>
                <div className="mb-1.5 flex items-center gap-2 px-2">
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-lg",
                      section.well
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {section.title}
                  </span>
                </div>

                <div className="space-y-0.5">
                  {section.items.map((item) => (
                    <NavLink
                      key={item.id}
                      to={item.path ? `/app/settings/${item.path}` : "/app/settings"}
                      end={!item.path}
                      className={({ isActive }) =>
                        cn(
                          "block rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                          isActive
                            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                            : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                        )
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
      </aside>

      <div className="min-w-0 flex-1 overflow-y-auto bg-gradient-to-b from-muted/40 to-muted/10">
        <Outlet />
      </div>
    </div>
  );
}
