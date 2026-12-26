import { useState } from "react";
import { useLocation } from "react-router-dom";
import { MoreHorizontal, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  useAppNavItems,
  normalizeAppPage,
  isAppNavItemActive,
  type AppNavItem,
} from "@/hooks/useAppNavItems";

interface MobileBottomNavProps {
  currentPage: string;
  onPageChange: (page: string) => void;
  userRole?: string;
}

/**
 * Mobile-only bottom tab bar — mirrors primary sidebar destinations.
 */
export function MobileBottomNav({
  currentPage,
  onPageChange,
  userRole = "Employee",
}: MobileBottomNavProps) {
  const location = useLocation();
  const currentView =
    new URLSearchParams(location.search).get("view") ?? "employee";
  const activePage = normalizeAppPage(currentPage);
  const { primaryItems, moreItems, otherDashboards, sections } = useAppNavItems(userRole);
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (item: AppNavItem) =>
    isAppNavItemActive(item, activePage, location.pathname, currentView);

  const moreActive = !primaryItems.some(isActive) && moreItems.some(isActive);

  const go = (href: string) => {
    onPageChange(href);
    setMoreOpen(false);
  };

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-card md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        aria-label="Primary"
      >
        <div className="mx-auto flex h-14 max-w-lg items-stretch justify-around px-1">
          {primaryItems.map((item) => {
            const active = isActive(item);
            const Icon = item.icon;
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => go(item.href)}
                className={cn(
                  "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 transition-colors",
                  active
                    ? "text-foreground"
                    : "text-muted-foreground"
                )}
              >
                <span className="relative">
                  <Icon
                    className={cn(
                      "h-[22px] w-[22px]",
                      item.iconClass,
                      active && "stroke-[2.25px]"
                    )}
                  />
                  {item.badge ? (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  ) : null}
                </span>
                <span
                  className={cn(
                    "max-w-full truncate text-[10px] leading-none",
                    active ? "font-semibold" : "font-medium"
                  )}
                >
                  {item.title === "Running tasks" ? "Running" : item.title}
                </span>
                {active && (
                  <span className="absolute inset-x-3 top-0 h-0.5 rounded-b-full bg-primary" />
                )}
              </button>
            );
          })}

          {moreItems.length > 0 && (
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={cn(
                "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 transition-colors",
                moreActive || moreOpen
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <MoreHorizontal className="h-[22px] w-[22px]" />
              <span
                className={cn(
                  "text-[10px] leading-none",
                  moreActive || moreOpen ? "font-semibold" : "font-medium"
                )}
              >
                More
              </span>
              {(moreActive || moreOpen) && (
                <span className="absolute inset-x-3 top-0 h-0.5 rounded-b-full bg-primary" />
              )}
            </button>
          )}
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[75vh] rounded-t-lg px-0 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
        >
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-muted-foreground/30" />
          <SheetHeader className="px-4 pb-2 text-left">
            <SheetTitle className="text-sm font-semibold">More</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto px-2 pb-2">
            {[{ label: "Dashboards", items: otherDashboards }, ...sections].map((section) => {
              const overflow = section.items.filter((item) =>
                moreItems.some((m) => m.href === item.href)
              );
              if (overflow.length === 0) return null;
              return (
                <div key={section.label} className="mb-3">
                  <p className="mb-1.5 px-3 text-xs font-medium text-muted-foreground">
                    {section.label}
                  </p>
                  <div className="space-y-0.5">
                    {overflow.map((item) => {
                      const active = isActive(item);
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.href}
                          type="button"
                          onClick={() => go(item.href)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors",
                            active
                              ? "bg-selected text-brand-ink"
                              : "text-foreground hover:bg-muted/60"
                          )}
                          >
                          <Icon className={cn("h-4 w-4 shrink-0", item.iconClass)} />
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">
                            {item.title}
                          </span>
                          {item.badge ? (
                            <span
                              className={cn(
                                "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                                active
                                  ? "bg-primary-foreground/20 text-primary-foreground"
                                  : "bg-primary text-primary-foreground"
                              )}
                            >
                              {item.badge}
                            </span>
                          ) : null}
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export default MobileBottomNav;
