import { TableShimmer } from "@/components/ui/content-shimmer";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { Eye, Pencil, Plus, Shield, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useRoles } from "@/hooks/useRoles";
import { useDeleteRole } from "@/hooks/useDeleteRole";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";
import { SettingsPageHeader, settingsPrimaryButtonClass } from "./SettingsControls";
import { isBuiltInAdminRole } from "./roleFormUtils";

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
  return "Could not load roles.";
}

export default function RolesListPage() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const navigate = useNavigate();
  const { data: roles = [], isLoading, isError, error, refetch, isFetching } =
    useRoles();
  const deleteRoleMutation = useDeleteRole();

  const [roleToDelete, setRoleToDelete] = useState<{
    roleId: number;
    roleName: string;
    isActive: boolean;
  } | null>(null);

  const handleConfirmDelete = async () => {
    if (!roleToDelete) return;
    try {
      await deleteRoleMutation.mutateAsync({
        roleId: roleToDelete.roleId,
        isActive: false,
      });
      toast.success("Role deleted.");
      setRoleToDelete(null);
    } catch (err: unknown) {
      const msg = getQueryErrorMessage(err);
      toast.error(msg);
    }
  };

  if (!isAdmin) {
    return <Navigate to="/app/dashboard" replace />;
  }

  const errorMessage = isError ? getQueryErrorMessage(error) : "";

  return (
    <div className="flex h-full flex-col overflow-hidden text-foreground">
      <SettingsPageHeader
        icon={<Shield />}
        title="Roles & permissions"
        description="Define roles and the pages each one can open."
        actions={
          <Button
            className={settingsPrimaryButtonClass}
            onClick={() => navigate("/app/settings/roles/new")}
          >
            <Plus className="h-3.5 w-3.5" />
            Add new role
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
                  <TableHead className="w-[100px] px-4 py-3 text-xs font-semibold">
                    Status
                  </TableHead>
                  <TableHead className="min-w-[160px] px-4 py-3 text-xs font-semibold">
                    Permissions
                  </TableHead>
                  <TableHead className="min-w-[150px] px-4 py-3 text-xs font-semibold">
                    Created
                  </TableHead>
                  <TableHead className="min-w-[150px] px-4 py-3 text-xs font-semibold">
                    Updated
                  </TableHead>
                  <TableHead className="w-[96px] px-4 py-3 text-center text-xs font-semibold">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-12 text-center text-sm text-muted-foreground"
                    >
                      {isFetching
                        ? "Refreshing…"
                        : "No roles found. Add a role to get started."}
                    </TableCell>
                  </TableRow>
                ) : (
                  roles.map((row) => (
                    <TableRow key={row.roleId} className="text-xs">
                      <TableCell className="px-4 py-3 font-mono text-muted-foreground">
                        {row.roleId}
                      </TableCell>
                      <TableCell className="px-4 py-3 font-medium text-foreground">
                        {row.roleName}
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
                      <TableCell className="max-w-[240px] truncate px-4 py-3 text-muted-foreground">
                        {isBuiltInAdminRole(row.roleName)
                          ? "Full access"
                          : row.detailsJson &&
                              typeof row.detailsJson === "string" &&
                              row.detailsJson.trim().length > 0
                            ? "Configured"
                            : "—"}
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
                            title={isBuiltInAdminRole(row.roleName) ? "View permissions" : "Edit role"}
                            aria-label={isBuiltInAdminRole(row.roleName) ? "View permissions" : "Edit role"}
                            onClick={() =>
                              navigate(`/app/settings/roles/${row.roleId}/edit`)
                            }
                          >
                            {isBuiltInAdminRole(row.roleName) ? (
                              <Eye className="h-4 w-4" />
                            ) : (
                              <Pencil className="h-4 w-4" />
                            )}
                          </Button>
                          {!isBuiltInAdminRole(row.roleName) && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            title="Delete role"
                            onClick={() =>
                              setRoleToDelete({
                                roleId: row.roleId,
                                roleName: row.roleName,
                                isActive: row.isActive,
                              })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                          )}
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

      <AlertDialog
        open={roleToDelete !== null}
        onOpenChange={(open) => !open && setRoleToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete role?</AlertDialogTitle>
            <AlertDialogDescription>
              {roleToDelete
                ? `This will remove "${roleToDelete.roleName}". This cannot be undone.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteRoleMutation.isLoading}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteRoleMutation.isLoading}
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmDelete();
              }}
            >
              {deleteRoleMutation.isLoading ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
