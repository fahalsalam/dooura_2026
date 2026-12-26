import { RefreshCw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useVersionCheck, reloadToNewVersion } from "@/lib/version";

/**
 * Bottom-corner prompt shown when a newer build has been deployed while this
 * tab was open. Renders nothing the rest of the time, which is ~always.
 *
 * Bottom-right rather than a top bar on purpose: a top banner shifts the whole
 * layout down, and Dooura's pages pin their headers and scroll only the table
 * region — a sudden height change there is jarring mid-scroll.
 */
export function UpdateAvailableBanner() {
  const { newVersion, dismiss } = useVersionCheck();

  if (!newVersion) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-[100] flex max-w-sm items-start gap-3 rounded-lg border bg-card p-4 text-card-foreground shadow-lg"
    >
      <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-primary" />

      <div className="flex-1 space-y-2">
        <div>
          <p className="text-sm font-medium">A new version is available</p>
          <p className="text-xs text-muted-foreground">
            Reload to get the latest changes. Save any open work first.
          </p>
        </div>
        <Button size="sm" className="h-8 text-xs" onClick={reloadToNewVersion}>
          Reload now
        </Button>
      </div>

      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="text-muted-foreground transition-colors hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
