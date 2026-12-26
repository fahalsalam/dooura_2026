import { PanelShimmer } from "@/components/ui/content-shimmer";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "react-query";
import { Loader2, Search, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getAdminUsers } from "@/services/adminUsers";
import { useSiteEmployees, useSetSiteEmployees } from "@/hooks/useSiteEmployees";
import type { SiteDto } from "@/types/site";

function extractApiMessage(err: unknown, fallback: string): string {
  if (
    err &&
    typeof err === "object" &&
    "response" in err &&
    (err as { response?: { data?: { message?: unknown } } }).response?.data
  ) {
    const msg = (err as { response: { data: { message?: unknown } } }).response.data
      .message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

type SiteEmployeesDialogProps = {
  /** The site whose crew is being edited. Null closes the dialog. */
  site: SiteDto | null;
  onClose: () => void;
};

/**
 * Bulk-assign employees to a site: the whole tenant roster with checkboxes,
 * searchable, with select-all / clear-all. Saving REPLACES the site's crew in a
 * single call, so what you see ticked is exactly what ends up stored.
 */
export function SiteEmployeesDialog({ site, onClose }: SiteEmployeesDialogProps) {
  const open = site !== null;

  // The full tenant roster to pick from (reuses the existing /getAllusers reader).
  const {
    data: allUsers = [],
    isLoading: usersLoading,
    isError: usersError,
  } = useQuery(["admin-users"], getAdminUsers, { enabled: open });

  // Who is already on this site.
  const { data: assigned = [], isLoading: assignedLoading } = useSiteEmployees(
    site?.siteId ?? null
  );
  const saveMutation = useSetSiteEmployees();

  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [query, setQuery] = useState("");

  // Seed the checkboxes from the saved crew ONCE per site, after its fetch settles.
  // The ref guard matters: `assigned` is a fresh array on every render (react-query
  // `select` re-maps it), so a plain dependency would re-seed on each render and
  // wipe ticks while the user is still choosing.
  const seededForSiteRef = useRef<number | null>(null);
  useEffect(() => {
    if (!open || !site) {
      seededForSiteRef.current = null;
      return;
    }
    if (assignedLoading) return;
    if (seededForSiteRef.current === site.siteId) return;
    setQuery("");
    setSelected(new Set(assigned.map((a) => a.userId)));
    seededForSiteRef.current = site.siteId;
  }, [open, site, assignedLoading, assigned]);

  const loading = usersLoading || assignedLoading;

  const rows = useMemo(() => {
    return allUsers
      .map((u) => ({
        userId: Number.parseInt(u.id, 10),
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: u.isActive,
      }))
      .filter((u) => Number.isFinite(u.userId) && u.userId > 0);
  }, [allUsers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [rows, query]);

  const toggle = (userId: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  /** Select-all applies to what's CURRENTLY filtered, so a search narrows it. */
  const allFilteredSelected =
    filtered.length > 0 && filtered.every((u) => selected.has(u.userId));

  const toggleAllFiltered = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) filtered.forEach((u) => next.delete(u.userId));
      else filtered.forEach((u) => next.add(u.userId));
      return next;
    });
  };

  const handleSave = async () => {
    if (!site) return;
    try {
      await saveMutation.mutateAsync({
        siteId: site.siteId,
        userIds: Array.from(selected),
      });
      toast.success(
        selected.size === 0
          ? `Cleared all employees from "${site.siteName}".`
          : `${selected.size} employee${selected.size > 1 ? "s" : ""} mapped to "${site.siteName}".`
      );
      onClose();
    } catch (err: unknown) {
      toast.error(extractApiMessage(err, "Could not save the employee mapping."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col gap-0 p-0">
        <DialogHeader className="border-b px-6 py-4 text-left">
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            Assign employees — {site?.siteName}
          </DialogTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Tick everyone who works at this site. Saving replaces the site's current
            list with your selection.
          </p>
        </DialogHeader>

        <div className="border-b px-6 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, email or role…"
              className="search-field h-9 pl-8 text-xs"
              autoComplete="off"
            />
          </div>

          <div className="mt-3 flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={allFilteredSelected}
                onChange={toggleAllFiltered}
                disabled={loading || filtered.length === 0}
                className="h-3.5 w-3.5 cursor-pointer accent-indigo-600"
              />
              <span className="font-medium">
                {query.trim()
                  ? `Select all ${filtered.length} matching`
                  : `Select all (${filtered.length})`}
              </span>
            </label>
            <span className="text-xs text-muted-foreground">
              {selected.size} selected
            </span>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
          {loading ? (
            <PanelShimmer rows={5} />
          ) : usersError ? (
            <div className="py-16 text-center text-sm text-destructive">
              Could not load the employee list.
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              {query.trim() ? "No employees match that search." : "No employees found."}
            </div>
          ) : (
            filtered.map((u) => (
              <label
                key={u.userId}
                className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-xs hover:bg-muted"
              >
                <input
                  type="checkbox"
                  checked={selected.has(u.userId)}
                  onChange={() => toggle(u.userId)}
                  className="h-3.5 w-3.5 cursor-pointer accent-indigo-600"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">
                    {u.name}
                    {!u.isActive && (
                      <span className="ml-2 text-[10px] font-normal text-muted-foreground">
                        (inactive)
                      </span>
                    )}
                  </span>
                  {u.email ? (
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {u.email}
                    </span>
                  ) : null}
                </span>
                {u.role ? (
                  <span className="shrink-0 rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[10px] text-muted-foreground">
                    {u.role}
                  </span>
                ) : null}
              </label>
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t px-6 py-4">
          <Button
            type="button"
            variant="ghost"
            className="h-9 text-xs"
            onClick={() => setSelected(new Set())}
            disabled={saveMutation.isLoading || selected.size === 0}
          >
            Clear all
          </Button>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9"
              onClick={onClose}
              disabled={saveMutation.isLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-9"
              onClick={handleSave}
              disabled={saveMutation.isLoading || loading}
            >
              {saveMutation.isLoading ? "Saving…" : `Save ${selected.size}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
