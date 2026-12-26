import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Shield, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  createEmptyPermissionMap,
  buildDetailsPayload,
} from "@/pages/Settings/roleFormUtils";
import { RolePermissionsEditor } from "@/pages/Settings/RolePermissionsEditor";
import {
  SectionHeader,
  FormField,
  TextField,
} from "@/pages/Settings/SettingsControls";
import { useCreateRole } from "@/hooks/useCreateRole";
import type { PagePermissionMap } from "@/types/role";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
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
  return "Could not create role.";
}

export default function CreateRolePage() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const navigate = useNavigate();
  const createRoleMutation = useCreateRole();
  const [roleName, setRoleName] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [permission, setPermission] = useState<PagePermissionMap>(() =>
    createEmptyPermissionMap()
  );

  if (!isAdmin) {
    return <Navigate to="/app/dashboard" replace />;
  }

  const handleSave = async () => {
    const trimmed = roleName.trim();
    if (!trimmed) {
      toast.error("Enter a role name.");
      return;
    }
    const payload = buildDetailsPayload(permission);
    try {
      await createRoleMutation.mutateAsync({
        roleName: trimmed,
        isActive,
        detailsJson: JSON.stringify(payload),
      });
      toast.success("Role created.");
      navigate("/app/settings/roles");
    } catch (err: unknown) {
      toast.error(extractApiMessage(err));
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <SectionHeader
        icon={<Shield className="h-4 w-4" />}
        title="Create role"
        subtitle="Users & Access · Permissions"
        actions={
          <Button
            size="sm"
            onClick={handleSave}
            disabled={createRoleMutation.isLoading}
          >
            {createRoleMutation.isLoading ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="mr-1.5 h-3.5 w-3.5" />
            )}
            Create role
          </Button>
        }
      />

      <div className="space-y-5 px-6 pb-6 pt-4">
        <div className="grid gap-4 rounded-2xl border border-border/60 bg-card p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:grid-cols-2">
          <FormField label="Role name" required>
            <TextField
              value={roleName}
              onChange={setRoleName}
              placeholder="e.g. Project Manager"
            />
          </FormField>
          <FormField label="Status">
              <div className="flex h-10 items-center gap-3">
              <Switch
                checked={isActive}
                onCheckedChange={setIsActive}
                aria-label="Role status"
              />
              <span className="text-xs text-muted-foreground">
                {isActive
                  ? "Active — can be assigned to people."
                  : "Inactive — kept for records, not assignable."}
              </span>
            </div>
          </FormField>
        </div>

        {/* Permission matrix */}
        <RolePermissionsEditor
          permission={permission}
          setPermission={setPermission}
        />
      </div>
    </div>
  );
}
