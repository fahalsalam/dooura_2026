import { TableShimmer } from "@/components/ui/content-shimmer";
import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Shield, RotateCcw, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";

import {
  createEmptyPermissionMap,
  createFullPermissionMap,
  isBuiltInAdminRole,
  mergeDetailsJsonIntoPermissions,
  buildDetailsPayload,
} from "@/pages/Settings/roleFormUtils";
import { RolePermissionsEditor } from "@/pages/Settings/RolePermissionsEditor";
import { SectionHeader } from "@/pages/Settings/SettingsControls";
import { useRole } from "@/hooks/useRole";
import { useUpdateRole } from "@/hooks/useUpdateRole";
import type { PagePermissionMap } from "@/types/role";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";

function extractApiMessage(err: unknown): string {
  if (
    err &&
    typeof err === "object" &&
    "response" in err &&
    err.response &&
    typeof err.response === "object" &&
    "data" in err.response &&
    err.response.data &&
    typeof err.response.data === "object" &&
    "message" in err.response.data
  ) {
    return String((err.response.data as { message?: unknown }).message);
  }
  return "Could not save role.";
}

export default function EditRolePage() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const navigate = useNavigate();
  const { roleId: roleIdParam } = useParams<{ roleId: string }>();
  const roleId = roleIdParam ? parseInt(roleIdParam, 10) : NaN;

  const { data: role, isLoading, isError, isSuccess } = useRole(
    Number.isFinite(roleId) ? roleId : null
  );
  const updateMutation = useUpdateRole(roleId);

  const [permission, setPermission] = useState<PagePermissionMap>(() =>
    createEmptyPermissionMap()
  );
  const [baseline, setBaseline] = useState("");

  useEffect(() => {
    if (!role) return;
    const perm = isBuiltInAdminRole(role.roleName)
      ? createFullPermissionMap()
      : mergeDetailsJsonIntoPermissions(role.detailsJson);
    setPermission(perm);
    setBaseline(JSON.stringify(perm));
  }, [role]);

  if (!isAdmin) {
    return <Navigate to="/app/dashboard" replace />;
  }

  if (!Number.isFinite(roleId) || roleId <= 0) {
    return <Navigate to="/app/settings/roles" replace />;
  }

  const locked = Boolean(role && isBuiltInAdminRole(role.roleName));
  const dirty = !locked && baseline !== "" && baseline !== JSON.stringify(permission);

  const handleReset = () => {
    if (!role) return;
    setPermission(mergeDetailsJsonIntoPermissions(role.detailsJson));
  };

  const handleSave = async () => {
    if (!role) return;
    const payload = buildDetailsPayload(permission);
    try {
      await updateMutation.mutateAsync({
        roleName: role.roleName,
        isActive: role.isActive,
        detailsJson: JSON.stringify(payload),
      });
      toast.success("Role updated.");
      navigate("/app/settings/roles");
    } catch (err: unknown) {
      toast.error(extractApiMessage(err));
    }
  };

  const header = (
    <SectionHeader
      icon={<Shield className="h-4 w-4" />}
      title={role ? role.roleName : "Edit role"}
      subtitle={
        locked
          ? "Users & Access · Full access is locked"
          : "Users & Access · Permissions"
      }
      actions={
        locked ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
            <Lock className="h-3.5 w-3.5" />
            Full access
          </span>
        ) : role ? (
          <>
            {dirty && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleReset}
                disabled={updateMutation.isLoading}
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset
              </Button>
            )}
            <Button
              size="sm"
              onClick={handleSave}
              disabled={!dirty || updateMutation.isLoading}
            >
              {updateMutation.isLoading && (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              )}
              Save changes
            </Button>
          </>
        ) : null
      }
    />
  );

  return (
    <div className="h-full overflow-y-auto">
      {header}

      {isLoading && (
        <TableShimmer />
      )}

      {!isLoading && isError && (
        <div className="flex flex-col items-center justify-center gap-3 p-16 text-center text-sm">
          <p className="text-destructive">Could not load this role.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/app/settings/roles")}
          >
            Back to list
          </Button>
        </div>
      )}

      {!isLoading && !isError && isSuccess && !role && (
        <div className="flex flex-col items-center justify-center gap-3 p-16 text-center text-sm">
          <p className="text-muted-foreground">This role was not found.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/app/settings/roles")}
          >
            Back to list
          </Button>
        </div>
      )}

      {!isLoading && role && (
        <div className="space-y-5 px-6 pb-6 pt-4">
          <RolePermissionsEditor
            permission={permission}
            setPermission={setPermission}
            readOnly={locked}
          />
        </div>
      )}
    </div>
  );
}
