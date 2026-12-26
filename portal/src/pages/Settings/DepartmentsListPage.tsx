import { TableShimmer } from "@/components/ui/content-shimmer";
import { useState } from "react";
import { Navigate } from "react-router-dom";
import { format, parseISO } from "date-fns";
import {
  Building2,
  Eye,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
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
import { useAdminDepartments } from "@/hooks/useAdminDepartments";
import { useDeleteAdminDepartment } from "@/hooks/useDeleteAdminDepartment";
import type { AdminDepartmentDto } from "@/types/department";
import { DepartmentSheet } from "@/pages/Settings/components/DepartmentSheet";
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
  return "Could not load departments.";
}

export default function DepartmentsListPage() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const {
    data: departments = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useAdminDepartments();

  const [viewDept, setViewDept] = useState<AdminDepartmentDto | null>(null);
  const [editDept, setEditDept] = useState<AdminDepartmentDto | null>(null);
  const [deleteDept, setDeleteDept] = useState<AdminDepartmentDto | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const deleteMutation = useDeleteAdminDepartment();

  const handleDelete = async () => {
    if (!deleteDept) return;
    try {
      await deleteMutation.mutateAsync(deleteDept.departmentId);
      toast.success(`"${deleteDept.departmentName}" deleted.`);
      setDeleteDept(null);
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
        icon={<Building2 />}
        title="Departments"
        description="Organisation departments used by employees and reports."
        actions={
          <Button className={settingsPrimaryButtonClass} onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add department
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
                  <TableHead className="w-[72px] px-4 py-3 text-xs font-semibold">
                    ID
                  </TableHead>
                  <TableHead className="min-w-[140px] px-4 py-3 text-xs font-semibold">
                    Name
                  </TableHead>
                  <TableHead className="min-w-[120px] px-4 py-3 text-xs font-semibold">
                    Status
                  </TableHead>
                  <TableHead className="min-w-[180px] px-4 py-3 text-xs font-semibold">
                    Details
                  </TableHead>
                  <TableHead className="min-w-[140px] px-4 py-3 text-xs font-semibold">
                    Created
                  </TableHead>
                  <TableHead className="min-w-[140px] px-4 py-3 text-xs font-semibold">
                    Updated
                  </TableHead>
                  <TableHead className="w-[120px] px-4 py-3 text-center text-xs font-semibold">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-12 text-center text-sm text-muted-foreground"
                    >
                      {isFetching
                        ? "Refreshing…"
                        : "No departments yet. Add one to get started."}
                    </TableCell>
                  </TableRow>
                ) : (
                  departments.map((row) => (
                    <TableRow key={row.departmentId} className="text-xs">
                      <TableCell className="px-4 py-3 font-mono text-muted-foreground">
                        {row.departmentId}
                      </TableCell>
                      <TableCell className="px-4 py-3 font-medium text-foreground">
                        {row.departmentName}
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
                      <TableCell className="max-w-[220px] truncate px-4 py-3 text-muted-foreground">
                        {row.departmentDetailsJson ?? "—"}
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
                            onClick={() => setViewDept(row)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            title="Edit department"
                            onClick={() => setEditDept(row)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            title={row.isActive ? "Delete department" : "Already inactive"}
                            disabled={!row.isActive || deleteMutation.isLoading}
                            onClick={() => setDeleteDept(row)}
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

      <DepartmentSheet open={createOpen} onOpenChange={setCreateOpen} />

      <DepartmentSheet
        open={editDept !== null}
        onOpenChange={(o) => !o && setEditDept(null)}
        department={editDept}
      />

      <Dialog open={viewDept !== null} onOpenChange={(o) => !o && setViewDept(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Department details</DialogTitle>
          </DialogHeader>
          {viewDept && (
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs font-medium text-muted-foreground">ID</p>
                <p className="font-mono">{viewDept.departmentId}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Name</p>
                <p>{viewDept.departmentName}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Active
                </p>
                <p>{viewDept.isActive ? "Yes" : "No"}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  departmentDetailsJson
                </p>
                <pre className="mt-1 max-h-48 overflow-auto rounded-md bg-muted p-3 text-xs">
                  {viewDept.departmentDetailsJson ?? "—"}
                </pre>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                <span>Created: {formatTimestamp(viewDept.createdAt)}</span>
                <span>Updated: {formatTimestamp(viewDept.updatedAt)}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDept !== null} onOpenChange={(o) => !o && setDeleteDept(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete department</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <p className="text-muted-foreground">
              Delete{" "}
              <span className="font-semibold text-foreground">
                {deleteDept?.departmentName}
              </span>
              ? It will be deactivated and hidden from assignment lists. You can add it again later
              if needed.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-9"
                onClick={() => setDeleteDept(null)}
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
