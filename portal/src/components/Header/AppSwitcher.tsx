import { useEffect, useState } from "react";
import { LayoutGrid, Check } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { getSwitchableApps, type SwitchableApp } from "@/services/appSwitcher";

/**
 * Cross-product app switcher (Zoho/Google-waffle style) — jump between the VRILIX
 * family apps (ERP / CRM / HRMS / Dooura). The list comes from the Dooura API
 * (GET /auth/apps), which reads the central Identity Server product catalog.
 * Switching is a plain navigation: the shared central SSO session logs the user
 * into the target app with no new prompt. Mirrors the CRM app switcher.
 */
export function AppSwitcher() {
  const [apps, setApps] = useState<SwitchableApp[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getSwitchableApps().then((list) => {
      if (!cancelled) setApps(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Nothing to switch to (only Dooura, or catalog unavailable) → hide the control.
  if (apps.length < 2) return null;

  const go = (app: SwitchableApp) => {
    if (app.current) return;
    // Open the target app in a NEW tab (keep the current app open).
    window.open(app.url, "_blank", "noopener,noreferrer");
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Switch app"
          className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <LayoutGrid className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-3">
        <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">
          Switch app
        </p>
        <div className="grid grid-cols-3 gap-2">
          {apps.map((app) => (
            <button
              key={app.key}
              type="button"
              onClick={() => go(app)}
              disabled={app.current}
              className={cn(
                "group relative flex flex-col items-center gap-1.5 rounded-lg p-2.5",
                app.current ? "cursor-default bg-accent" : "hover:bg-accent"
              )}
            >
              <span
                className="grid h-11 w-11 place-items-center rounded-xl text-base font-bold text-white shadow-sm"
                style={{ backgroundColor: app.color || "#6366f1" }}
              >
                {app.short}
              </span>
              <span className="line-clamp-2 text-center text-[11px] font-medium leading-tight text-foreground">
                {app.name}
              </span>
              {app.current && (
                <span className="absolute right-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="h-2.5 w-2.5" />
                </span>
              )}
            </button>
          ))}
        </div>
        <p className="px-1 pt-2.5 text-[10px] text-muted-foreground">
          You're signed in — switching needs no new login.
        </p>
      </PopoverContent>
    </Popover>
  );
}

export default AppSwitcher;
