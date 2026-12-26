import { TableShimmer } from "@/components/ui/content-shimmer";
import { useState } from "react";
import { Navigate } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { Eye, MapPin, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSites } from "@/hooks/useSites";
import { useDeleteSite } from "@/hooks/useDeleteSite";
import type { SiteDto } from "@/types/site";
import { SiteSheet } from "@/pages/Settings/components/SiteSheet";
import { SiteEmployeesDialog } from "@/pages/Settings/components/SiteEmployeesDialog";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";
import { SettingsPageHeader, settingsPrimaryButtonClass } from "./SettingsControls";

function formatTimestamp(value: string | null): string {
  if (!value) return "—";
  try {
    const d = parseISO(value);
    if (Number.isNaN(d.getTime())) return value;
    return format(d, "MMM d, yyyy HH:mm");
  } catch {
    return value;
  }
}

function getQueryErrorMessage(error: unknown): string {
  if (
    error &&
    typeof error === "object" &&
    "response" in error &&
    (error as { response?: { data?: { message?: unknown } } }).response?.data
  ) {
    const msg = (error as { response: { data: { message?: unknown } } }).response
      .data.message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  if (error instanceof Error && error.message) return error.message;
  return "Could not load sites.";
}

export default function SitesListPage() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const {
    data: sites = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useSites();

  const [viewSite, setViewSite] = useState<SiteDto | null>(null);
  const [editSite, setEditSite] = useState<SiteDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SiteDto | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [crewSite, setCrewSite] = useState<SiteDto | null>(null);
  const deleteMutation = useDeleteSite();

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.siteId);
      toast.success(`"${deleteTarget.siteName}" deleted.`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      toast.error(getQueryErrorMessage(err));
    }
  };

  if (!isAdmin) {
    return <Navigate to="/app/dashboard" replace />;
  }

  const errorMessage = isError ? getQueryErrorMessage(error) : "";

  return (
    <div className="flex h-full flex-col overflow-hidden text-foreground">
      <SettingsPageHeader
        icon={<MapPin />}
        title="Sites"
        description="Work sites shown on the project form. A project can run at more than one site."
        actions={
          <Button className={settingsPrimaryButtonClass} onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add site
          </Button>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col px-6 pb-6 pt-3">
        {isError && (
          <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <span>{errorMessage}</span>
            <button
              type="button"
              className="ml-3 underline underline-offset-2 hover:text-destructive/90"
              onClick={() => refetch()}
            >
              Retry
            </button>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-border/60 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          {isLoading ? (
            <TableShimmer />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-b bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-[72px] px-4 py-3 text-xs font-semibold">ID</TableHead>
                  <TableHead className="min-w-[180px] px-4 py-3 text-xs font-semibold">Site</TableHead>
                  <TableHead className="min-w-[100px] px-4 py-3 text-xs font-semibold">Code</TableHead>
                  <TableHead className="min-w-[120px] px-4 py-3 text-xs font-semibold">City</TableHead>
                  <TableHead className="min-w-[160px] px-4 py-3 text-xs font-semibold">Contact</TableHead>
                  <TableHead className="min-w-[110px] px-4 py-3 text-xs font-semibold">Employees</TableHead>
                  <TableHead className="min-w-[110px] px-4 py-3 text-xs font-semibold">Status</TableHead>
                  <TableHead className="min-w-[140px] px-4 py-3 text-xs font-semibold">Created</TableHead>
                  <TableHead className="w-[120px] px-4 py-3 text-center text-xs font-semibold">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sites.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-12 text-center text-sm text-muted-foreground">
                      {isFetching ? "Refreshing…" : "No sites yet. Add one to get started."}
                    </TableCell>
                  </TableRow>
                ) : (
                  sites.map((row) => (
                    <TableRow key={row.siteId} className="text-xs">
                      <TableCell className="px-4 py-3 font-mono text-muted-foreground">
                        {row.siteId}
                      </TableCell>
                      <TableCell className="px-4 py-3 font-medium text-foreground">
                        {row.siteName}
                        {row.address ? (
                          <span className="block text-[11px] font-normal text-muted-foreground">
                            {row.address}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-muted-foreground">
                        {row.siteCode || "—"}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-muted-foreground">
                        {row.city || "—"}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-muted-foreground">
                        {row.contactPerson || row.contactPhone ? (
                          <>
                            {row.contactPerson || "—"}
                            {row.contactPhone ? (
                              <span className="block text-[11px]">{row.contactPhone}</span>
                            ) : null}
                          </>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setCrewSite(row)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
                          title="Assign employees to this site"
                        >
                          <Users className="h-3 w-3" />
                          {row.employeeCount > 0
                            ? `${row.employeeCount} assigned`
                            : "Assign"}
                        </button>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <Badge
                          variant={row.isActive ? "default" : "secondary"}
                          className={
                            row.isActive
                              ? "border-emerald-600/30 bg-emerald-600/15 text-emerald-800 hover:bg-emerald-600/20"
                              : ""
                          }
                        >
                          {row.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {formatTimestamp(row.createdAt)}
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="flex justify-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            title="View details"
                            onClick={() => setViewSite(row)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {/* Assign employees, with the current headcount as a
                              corner badge so the crew size is visible without
                              opening the dialog. 99+ keeps the badge from
                              stretching the icon button. */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="relative h-8 w-8 overflow-visible text-muted-foreground hover:text-foreground"
                            title={
                              row.employeeCount > 0
                                ? `${row.employeeCount} employee${row.employeeCount > 1 ? "s" : ""} assigned`
                                : "Assign employees"
                            }
                            onClick={() => setCrewSite(row)}
                          >
                            <Users className="h-4 w-4" />
                            {row.employeeCount > 0 && (
                              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground ring-2 ring-card">
                                {row.employeeCount > 99 ? "99+" : row.employeeCount}
                              </span>
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            title="Edit site"
                            onClick={() => setEditSite(row)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            title={row.isActive ? "Delete site" : "Already inactive"}
                            disabled={!row.isActive || deleteMutation.isLoading}
                            onClick={() => setDeleteTarget(row)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      <SiteSheet open={createOpen} onOpenChange={setCreateOpen} />

      <SiteEmployeesDialog site={crewSite} onClose={() => setCrewSite(null)} />

      <SiteSheet
        open={editSite !== null}
        onOpenChange={(o) => !o && setEditSite(null)}
        site={editSite}
      />

      <Dialog open={viewSite !== null} onOpenChange={(o) => !o && setViewSite(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Site details</DialogTitle>
          </DialogHeader>
          {viewSite && (
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs font-medium text-muted-foreground">ID</p>
                <p className="font-mono">{viewSite.siteId}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Name</p>
                <p>{viewSite.siteName}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Code</p>
                  <p>{viewSite.siteCode || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">City</p>
                  <p>{viewSite.city || "—"}</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Address</p>
                <p>{viewSite.address || "—"}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Contact person</p>
                  <p>{viewSite.contactPerson || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Contact phone</p>
                  <p>{viewSite.contactPhone || "—"}</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Active</p>
                <p>{viewSite.isActive ? "Yes" : "No"}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                <span>Created: {formatTimestamp(viewSite.createdAt)}</span>
                <span>Updated: {formatTimestamp(viewSite.updatedAt)}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={deleteTarget !== null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete site</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <p className="text-muted-foreground">
              Delete{" "}
              <span className="font-semibold text-foreground">{deleteTarget?.siteName}</span>? It
              will be deactivated and hidden from the project form. Projects already linked to it
              keep the link, and you can reactivate it later.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-9"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteMutation.isLoading}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="h-9 bg-destructive text-white hover:bg-destructive/90"
                onClick={handleDelete}
                disabled={deleteMutation.isLoading}
              >
                {deleteMutation.isLoading ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
