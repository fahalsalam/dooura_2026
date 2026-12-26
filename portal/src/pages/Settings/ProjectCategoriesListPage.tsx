import { TableShimmer } from "@/components/ui/content-shimmer";
import { useState } from "react";
import { Navigate } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { Eye, FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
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
import { useProjectCategories } from "@/hooks/useProjectCategories";
import { useDeleteProjectCategory } from "@/hooks/useDeleteProjectCategory";
import type { ProjectCategoryDto } from "@/types/projectCategory";
import { ProjectCategorySheet } from "@/pages/Settings/components/ProjectCategorySheet";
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
  return "Could not load project categories.";
}

export default function ProjectCategoriesListPage() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const {
    data: categories = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useProjectCategories();

  const [viewCat, setViewCat] = useState<ProjectCategoryDto | null>(null);
  const [editCat, setEditCat] = useState<ProjectCategoryDto | null>(null);
  const [deleteCat, setDeleteCat] = useState<ProjectCategoryDto | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const deleteMutation = useDeleteProjectCategory();

  const handleDelete = async () => {
    if (!deleteCat) return;
    try {
      await deleteMutation.mutateAsync(deleteCat.categoryId);
      toast.success(`"${deleteCat.categoryName}" deleted.`);
      setDeleteCat(null);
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
        icon={<FolderTree />}
        title="Project categories"
        description="Categories shown when someone creates or edits a project."
        actions={
          <Button className={settingsPrimaryButtonClass} onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add category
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
                  <TableHead className="min-w-[160px] px-4 py-3 text-xs font-semibold">Name</TableHead>
                  <TableHead className="min-w-[120px] px-4 py-3 text-xs font-semibold">Status</TableHead>
                  <TableHead className="min-w-[140px] px-4 py-3 text-xs font-semibold">Created</TableHead>
                  <TableHead className="min-w-[140px] px-4 py-3 text-xs font-semibold">Updated</TableHead>
                  <TableHead className="w-[120px] px-4 py-3 text-center text-xs font-semibold">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-12 text-center text-sm text-muted-foreground">
                      {isFetching ? "Refreshing…" : "No categories yet. Add one to get started."}
                    </TableCell>
                  </TableRow>
                ) : (
                  categories.map((row) => (
                    <TableRow key={row.categoryId} className="text-xs">
                      <TableCell className="px-4 py-3 font-mono text-muted-foreground">{row.categoryId}</TableCell>
                      <TableCell className="px-4 py-3 font-medium text-foreground">{row.categoryName}</TableCell>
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
                      <TableCell className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {formatTimestamp(row.updatedAt)}
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="flex justify-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            title="View details"
                            onClick={() => setViewCat(row)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            title="Edit category"
                            onClick={() => setEditCat(row)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            title={row.isActive ? "Delete category" : "Already inactive"}
                            disabled={!row.isActive || deleteMutation.isLoading}
                            onClick={() => setDeleteCat(row)}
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

      <ProjectCategorySheet open={createOpen} onOpenChange={setCreateOpen} />

      <ProjectCategorySheet
        open={editCat !== null}
        onOpenChange={(o) => !o && setEditCat(null)}
        category={editCat}
      />

      <Dialog open={viewCat !== null} onOpenChange={(o) => !o && setViewCat(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Category details</DialogTitle>
          </DialogHeader>
          {viewCat && (
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs font-medium text-muted-foreground">ID</p>
                <p className="font-mono">{viewCat.categoryId}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Name</p>
                <p>{viewCat.categoryName}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Active</p>
                <p>{viewCat.isActive ? "Yes" : "No"}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                <span>Created: {formatTimestamp(viewCat.createdAt)}</span>
                <span>Updated: {formatTimestamp(viewCat.updatedAt)}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={deleteCat !== null} onOpenChange={(o) => !o && setDeleteCat(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete category</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <p className="text-muted-foreground">
              Delete{" "}
              <span className="font-semibold text-foreground">{deleteCat?.categoryName}</span>? It
              will be deactivated and hidden from the project dropdown. You can add it again later
              if needed.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-9"
                onClick={() => setDeleteCat(null)}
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
