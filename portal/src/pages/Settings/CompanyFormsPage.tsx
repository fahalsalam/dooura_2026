import { TableShimmer } from "@/components/ui/content-shimmer";
import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { CheckCircle2, FileText, FolderKanban, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useProjectTemplatesListQuery,
  useDeleteProjectTemplateMutation,
  useSetActiveProjectTemplateMutation,
} from "@/hooks/projectTemplates";
import type { ProjectTemplateListRow } from "@/services/projectTemplateApi";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";
import { SettingsPageHeader, settingsPrimaryButtonClass } from "./SettingsControls";

function formatTimestamp(value: string): string {
  try {
    const d = parseISO(value);
    if (Number.isNaN(d.getTime())) return value;
    return format(d, "MMM d, yyyy HH:mm");
  } catch {
    return value;
  }
}

export default function CompanyFormsPage() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const navigate = useNavigate();
  const { data: templates = [], isLoading: loading, isError, error } = useProjectTemplatesListQuery();
  const setActiveMutation = useSetActiveProjectTemplateMutation();
  const deleteMutation = useDeleteProjectTemplateMutation();
  /** The template waiting for a yes/no in the delete dialog. */
  const [toDelete, setToDelete] = useState<ProjectTemplateListRow | null>(null);

  useEffect(() => {
    if (isError && error) {
      toast.error(error instanceof Error ? error.message : "Could not load templates.");
    }
  }, [isError, error]);

  const settingActiveId = setActiveMutation.isLoading ? setActiveMutation.variables?.activeId ?? null : null;
  const deletingNumericId =
    deleteMutation.isLoading && deleteMutation.variables != null ? deleteMutation.variables : null;

  const setActive = (id: string) => {
    setActiveMutation.mutate(
      { activeId: id, rows: templates },
      {
        onSuccess: () => {
          toast.success("Active template updated.");
        },
        onError: (err: unknown) => {
          const msg = err instanceof Error ? err.message : "Could not update active template.";
          toast.error(msg);
        },
      }
    );
  };

  /** Opens the delete dialog; nothing is deleted until it is confirmed there. */
  const askDelete = (row: ProjectTemplateListRow) => {
    if (row.isActive) {
      toast.error("Set another template as active before you can delete this one.");
      return;
    }
    if (!Number.isFinite(Number.parseInt(row.id, 10))) {
      toast.error("Invalid template id.");
      return;
    }
    setToDelete(row);
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    deleteMutation.mutate(Number.parseInt(toDelete.id, 10), {
      onSuccess: () => {
        toast.success("Template deleted.");
        setToDelete(null);
      },
      onError: (err: unknown) => {
        const msg = err instanceof Error ? err.message : "Could not delete template.";
        toast.error(msg);
      },
    });
  };

  if (!isAdmin) {
    return <Navigate to="/app/dashboard" replace />;
  }

  return (
    <div className="flex h-full flex-col overflow-hidden text-foreground">
      <SettingsPageHeader
        icon={<FileText />}
        title="Company forms"
        description="The active project template is the form people fill in when they create a project."
        actions={
          <Button
            type="button"
            className={settingsPrimaryButtonClass}
            onClick={() => navigate("/app/settings/forms/project/new")}
            disabled={loading}
          >
            <Plus className="h-3.5 w-3.5" />
            Add template
          </Button>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col px-6 pb-6 pt-3">
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-3 border-b border-border/40 px-4 py-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FolderKanban className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold tracking-tight text-foreground">Project templates</h2>
              <p className="text-[12px] text-muted-foreground">
                Only one template is active. Set another as active before you delete the current one.
              </p>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[46%]">Template</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={3} className="p-0"><TableShimmer rows={5} /></TableCell>
                  </TableRow>
                ) : isError && templates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="py-16 text-center text-[13px] text-destructive">
                      Could not load templates. Refresh the page and try again.
                    </TableCell>
                  </TableRow>
                ) : templates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="py-16 text-center text-[13px] text-muted-foreground">
                      No project templates yet. Add one to shape the new-project form.
                    </TableCell>
                  </TableRow>
                ) : (
                  templates.map((row) => {
                    const isActive = row.isActive;
                    const isDeletingThisRow =
                      deletingNumericId != null && deletingNumericId === Number.parseInt(row.id, 10);
                    return (
                      <TableRow key={row.id} className="text-[13px]">
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <span className="font-semibold text-foreground">{row.name}</span>
                            {isActive ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                Active
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="tabular-nums text-[12px] text-muted-foreground">
                          {formatTimestamp(row.updatedAt)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1.5">
                            {!isActive ? (
                              <button
                                type="button"
                                disabled={setActiveMutation.isLoading || deleteMutation.isLoading}
                                onClick={() => setActive(row.id)}
                                className="rounded-xl px-2.5 py-1.5 text-[12px] font-semibold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60"
                              >
                                {settingActiveId === row.id ? "Updating…" : "Set active"}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              aria-label={`Edit ${row.name}`}
                              title="Edit template"
                              disabled={deleteMutation.isLoading}
                              onClick={() => navigate(`/app/settings/forms/project/${row.id}`)}
                              className="flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            {!isActive ? (
                              <button
                                type="button"
                                aria-label={`Delete ${row.name}`}
                                title="Delete template"
                                disabled={setActiveMutation.isLoading || deleteMutation.isLoading}
                                onClick={() => askDelete(row)}
                                className={cn(
                                  "flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                                )}
                              >
                                {isDeletingThisRow ? (
                                  <span className="text-[10px] font-medium">…</span>
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </button>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </section>
      </div>

      <AlertDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && !deleteMutation.isLoading && setToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.name.trim() || "this template"}?</AlertDialogTitle>
            <AlertDialogDescription>
              The template is removed from the list. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isLoading}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={deleteMutation.isLoading} onClick={confirmDelete}>
              {deleteMutation.isLoading ? "Deleting…" : "Delete template"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
