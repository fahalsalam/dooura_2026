import { PanelShimmer } from "@/components/ui/content-shimmer";
import { useState, useEffect, useRef } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { X, GripVertical, Search, Check, ChevronsUpDown, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { teams, normalizePositionToRoleId } from "../utils";
import { useRolePositionOptions } from "../useRolePositionOptions";
import { useRoles } from "@/hooks/useRoles";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";
import { toast } from "sonner";
import { Employee } from "../types";

type DepartmentOption = {
  departmentId: number;
  departmentName: string;
};

type ManagerOption = { id: number; name: string };

interface CreateEmployeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (employee: Omit<Employee, "id">, portalUserEmail: string, portalPassword: string) => void;
  /** Override team options (e.g. include user-created teams). Falls back to utils.teams. */
  teamOptions?: string[];
  /** Department list from settings API. */
  departmentOptions?: DepartmentOption[];
  /** Employees available to pick as the reporting manager. */
  managerOptions?: ManagerOption[];
  /** Id of the employee being edited — excluded from the manager list (no self-report). */
  currentEmployeeId?: number;
  /** When provided the dialog opens in "Edit" mode with fields pre-filled. */
  initialData?: Partial<Omit<Employee, "id">>;
}

const initialFormState = {
  name: "",
  email: "",
  phone: "",
  position: "",
  department: "",
  team: "",
  status: "active" as const,
  hireDate: "",
  address: "",
  manager: "",
  managerId: "",
  remuneration: "",
  otherOverheads: "",
  portalUserEmail: "",
  portalPassword: "",
};

/** Central VRILIX Identity Server minimum — the portal password doubles as it. */
const MIN_PASSWORD_LENGTH = 8;

const teamList = (options?: string[]) => options ?? teams;

export function CreateEmployeeDialog({
  open,
  onOpenChange,
  onSave,
  teamOptions,
  departmentOptions = [],
  managerOptions = [],
  currentEmployeeId,
  initialData,
}: CreateEmployeeDialogProps) {
  const isEditMode = !!initialData;
  const teamsToShow = teamList(teamOptions);
  const [formData, setFormData] = useState(initialFormState);
  // Managers the employee can report to (everyone except themselves).
  const availableManagers = managerOptions.filter(
    (m) => m.id !== currentEmployeeId
  );
  const [managerPickerOpen, setManagerPickerOpen] = useState(false);
  const [managerSearch, setManagerSearch] = useState("");
  const selectedManagerName =
    availableManagers.find((m) => String(m.id) === formData.managerId)?.name ?? "";
  const filteredManagers = availableManagers.filter((m) =>
    m.name.toLowerCase().includes(managerSearch.trim().toLowerCase())
  );
  const { activeRoles, isLoadingRoles } = useRolePositionOptions();
  // The API refuses a role or sign-in change from anyone else.
  const adminOnlyFields = !useAppSelector(selectIsAdmin) && isEditMode;
  const { data: roles = [] } = useRoles();
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [showPortalPassword, setShowPortalPassword] = useState(false);

  // Per-field validation messages, keyed by field name. Populated on submit and
  // cleared per-field as soon as the user fixes that field, so the highlight
  // disappears the moment it stops being true.
  const [errors, setErrors] = useState<Record<string, string>>({});

  /** Red border + red focus ring while a field is in error, normal border otherwise. */
  const fieldClass = (field: string, extra = "h-9 w-full") =>
    cn(
      extra,
      errors[field]
        ? "border-destructive focus-visible:ring-destructive"
        : "border-border"
    );

  /** Label turns red alongside its field so the row reads as one unit. */
  const labelClass = (field: string) =>
    cn(
      "text-xs font-medium",
      errors[field] ? "text-destructive" : "text-foreground"
    );

  const clearError = (field: string) =>
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  /** Stable key for this open session — avoids re-seeding on every parent re-render. */
  const seedKey = !open
    ? null
    : initialData
      ? `edit:${currentEmployeeId ?? initialData.email ?? initialData.name ?? "unknown"}`
      : "create";
  const seededKeyRef = useRef<string | null>(null);

  const applyInitialData = (data: Partial<Omit<Employee, "id">>) => {
    const matchedDepartment = departmentOptions.find(
      (d) =>
        (data.departmentId != null && d.departmentId === data.departmentId) ||
        d.departmentName === data.department
    );
    const matchedManagerByName =
      data.managerId == null && data.manager?.trim()
        ? managerOptions.find(
            (m) =>
              m.name.trim().toLowerCase() === data.manager!.trim().toLowerCase()
          )
        : undefined;
    const resolvedManagerId =
      data.managerId != null
        ? String(data.managerId)
        : matchedManagerByName
          ? String(matchedManagerByName.id)
          : "";
    setFormData({
      name: data.name ?? "",
      email: data.email ?? "",
      phone: data.phone ?? "",
      position: data.position ?? "",
      department:
        matchedDepartment?.departmentName ?? data.department ?? "",
      team: data.team ?? "",
      status: (data.status as typeof initialFormState["status"]) ?? "active",
      hireDate: data.hireDate ?? "",
      address: data.address ?? "",
      manager: data.manager ?? "",
      managerId: resolvedManagerId,
      remuneration:
        data.remuneration != null ? String(data.remuneration) : "",
      otherOverheads:
        data.otherOverheads != null ? String(data.otherOverheads) : "",
      portalUserEmail: data.portalUserEmail ?? "",
      portalPassword: "", // the API never sends it; blank keeps the current one
    });
    setSelectedDepartmentId(
      matchedDepartment ? String(matchedDepartment.departmentId) : ""
    );
  };

  // Seed once per open session. Do not re-run on departmentOptions/managerOptions
  // identity changes (window-focus refetch) — that was wiping in-progress input.
  useEffect(() => {
    if (!open || seedKey == null) {
      seededKeyRef.current = null;
      setFormData(initialFormState);
      setSelectedDepartmentId("");
      setShowPortalPassword(false);
      setErrors({});
      return;
    }

    if (seededKeyRef.current === seedKey) return;
    seededKeyRef.current = seedKey;

    if (initialData) {
      applyInitialData(initialData);
    } else {
      setFormData(initialFormState);
      setSelectedDepartmentId("");
    }
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed once per open session key
  }, [open, seedKey]);

  // When edit opens before departments/managers have loaded, resolve selects once options arrive
  // without resetting the rest of the form.
  useEffect(() => {
    if (!open || !initialData) return;

    if (!selectedDepartmentId && departmentOptions.length > 0) {
      const matchedDepartment = departmentOptions.find(
        (d) =>
          (initialData.departmentId != null &&
            d.departmentId === initialData.departmentId) ||
          d.departmentName === initialData.department ||
          d.departmentName === formData.department
      );
      if (matchedDepartment) {
        setSelectedDepartmentId(String(matchedDepartment.departmentId));
        setFormData((prev) => ({
          ...prev,
          department: matchedDepartment.departmentName,
        }));
      }
    }

    if (!formData.managerId && managerOptions.length > 0) {
      const resolved =
        initialData.managerId != null
          ? String(initialData.managerId)
          : initialData.manager?.trim()
            ? String(
                managerOptions.find(
                  (m) =>
                    m.name.trim().toLowerCase() ===
                    initialData.manager!.trim().toLowerCase()
                )?.id ?? ""
              )
            : "";
      if (resolved) {
        setFormData((prev) =>
          prev.managerId === resolved ? prev : { ...prev, managerId: resolved }
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only resolve missing select ids
  }, [open, initialData, departmentOptions, managerOptions]);

  // Once roles load, store role id string in position (maps legacy role names too).
  useEffect(() => {
    if (!open || roles.length === 0) return;
    setFormData((prev) => {
      const next = normalizePositionToRoleId(prev.position, roles);
      return prev.position !== next ? { ...prev, position: next } : prev;
    });
  }, [open, roles]);

  const handleSubmit = () => {
    // Collect EVERY problem in one pass, so the user sees all of them at once
    // instead of fixing one field and being told about the next.
    const found: Record<string, string> = {};

    if (!formData.name.trim()) found.name = "Name is required.";
    if (!formData.email.trim()) found.email = "Email is required.";
    if (!formData.position) found.position = "Select a position.";
    if (!selectedDepartmentId) found.department = "Select a department.";
    if (!adminOnlyFields && !formData.portalUserEmail.trim())
      found.portalUserEmail = "Portal email is required for the employee to log in.";
    if (!isEditMode && !formData.portalPassword)
      found.portalPassword = "Set a login password.";
    // This password is also the employee's central VRILIX password, and the
    // Identity Server rejects anything shorter — a short one used to save fine
    // here and leave the employee unable to sign in.
    else if (!adminOnlyFields && formData.portalPassword && formData.portalPassword.length < MIN_PASSWORD_LENGTH)
      found.portalPassword = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;

    const selectedDepartment = departmentOptions.find(
      (d) => String(d.departmentId) === selectedDepartmentId
    );
    if (selectedDepartmentId && !selectedDepartment)
      found.department = "Select a valid department.";

    if (Object.keys(found).length > 0) {
      setErrors(found);
      const count = Object.keys(found).length;
      toast.error(
        count === 1
          ? "1 field needs attention"
          : `${count} fields need attention`,
        { description: "The highlighted fields below are required." }
      );
      // Bring the first offender into view — the form scrolls, so a field that
      // is highlighted off-screen would look like nothing happened.
      const firstField = Object.keys(found)[0];
      requestAnimationFrame(() => {
        const el = document.querySelector(`[data-field="${firstField}"]`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return;
    }

    setErrors({});
    if (!selectedDepartment) return;

    const remuneration = formData.remuneration && !isNaN(Number(formData.remuneration)) ? Number(formData.remuneration) : undefined;
    const otherOverheads = formData.otherOverheads && !isNaN(Number(formData.otherOverheads)) ? Number(formData.otherOverheads) : undefined;
    const totalRate = (remuneration ?? 0) + (otherOverheads ?? 0);

    // Resolve the picked reporting manager into a stable id + display name.
    const selectedManager = availableManagers.find(
      (m) => String(m.id) === formData.managerId
    );

    onSave(
      {
        ...formData,
        departmentId: selectedDepartment.departmentId,
        department: selectedDepartment.departmentName,
        team: formData.team || undefined,
        hireDate: formData.hireDate || new Date().toISOString().split("T")[0],
        manager: selectedManager?.name ?? "",
        managerId: selectedManager?.id,
        remuneration,
        otherOverheads,
        hourlyRate: totalRate > 0 ? totalRate : undefined,
        portalUserEmail: formData.portalUserEmail,
      } as Omit<Employee, "id">,
      formData.portalUserEmail,
      formData.portalPassword
    );
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-[90vw] sm:w-[700px] md:w-[500px] rounded-lg p-0 flex flex-col overflow-hidden"
      >
        <div className="flex flex-col h-full overflow-hidden">
          {/* Header */}
          <div className="px-6 py-2 border-b flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="text-lg font-semibold text-foreground">
                {isEditMode ? "Edit Employee" : "Add New Employee"}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => onOpenChange(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto ">
            <div className="px-5 py-3 space-y-4">
              {/* Employee Details */}
              <div className="space-y-4">
                {/* Name */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className={labelClass("name")}>
                      Name *
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Input
                      data-field="name"
                      placeholder="Full name"
                      value={formData.name}
                      onChange={(e) => {
                        setFormData({ ...formData, name: e.target.value });
                        clearError("name");
                      }}
                      className={fieldClass("name")}
                    />
                    {errors.name && (
                      <p className="mt-1 text-[11px] text-destructive">{errors.name}</p>
                    )}
                  </div>
                </div>

                {/* Email */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className={labelClass("email")}>
                      Email *
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Input
                      type="email"
                      data-field="email"
                      placeholder="email@company.com"
                      value={formData.email}
                      onChange={(e) => {
                        setFormData({ ...formData, email: e.target.value });
                        clearError("email");
                      }}
                      className={fieldClass("email")}
                    />
                    {errors.email && (
                      <p className="mt-1 text-[11px] text-destructive">{errors.email}</p>
                    )}
                  </div>
                </div>

                {/* Phone */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Phone
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Input
                      placeholder="+1 (555) 123-4567"
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData({ ...formData, phone: e.target.value })
                      }
                      className="h-9  w-full border-border"
                    />
                  </div>
                </div>

                {/* Hire Date */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Hire Date
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Input
                      type="date"
                      value={formData.hireDate}
                      onChange={(e) =>
                        setFormData({ ...formData, hireDate: e.target.value })
                      }
                      className="h-9  w-full border-border"
                    />
                  </div>
                </div>

                {/* Position */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className={labelClass("position")}>
                      Position *
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Select
                      value={formData.position}
                      onValueChange={(value) => {
                        setFormData({ ...formData, position: value });
                        clearError("position");
                      }}
                      disabled={isLoadingRoles || adminOnlyFields}
                    >
                      <SelectTrigger
                        data-field="position"
                        className={fieldClass("position")}
                      >
                        <SelectValue
                          placeholder="Select position (role)"
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {isLoadingRoles ? (
                          <PanelShimmer rows={3} className="px-1 py-1" />
                        ) : activeRoles.length === 0 ? (
                          <div className="px-2 py-2 text-xs text-muted-foreground">
                            No roles found. Add roles under Settings â†’ Roles.
                          </div>
                        ) : (
                          activeRoles.map((r) => (
                            <SelectItem
                              key={r.roleId}
                              value={String(r.roleId)}
                            >
                              {r.roleName}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    {adminOnlyFields && (
                      <p className="mt-1 text-xs text-muted-foreground">Only a company admin can change this.</p>
                    )}
                    {errors.position && (
                      <p className="mt-1 text-[11px] text-destructive">{errors.position}</p>
                    )}
                  </div>
                </div>

                {/* Department */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className={labelClass("department")}>
                      Department *
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Select
                      value={selectedDepartmentId}
                      onValueChange={(value) => {
                        setSelectedDepartmentId(value);
                        clearError("department");
                      }}
                    >
                      <SelectTrigger
                        data-field="department"
                        className={fieldClass("department")}
                      >
                        <SelectValue
                          placeholder={
                            departmentOptions.length === 0
                              ? "No departments available"
                              : "Select department"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {departmentOptions.map((department) => (
                          <SelectItem
                            key={department.departmentId}
                            value={String(department.departmentId)}
                          >
                            {department.departmentName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.department && (
                      <p className="mt-1 text-[11px] text-destructive">{errors.department}</p>
                    )}
                  </div>
                </div>

                {/* Remuneration */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Remuneration
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Input
                      type="number"
                      min={0}
                      step={0.5}
                      placeholder="e.g. 40"
                      value={formData.remuneration}
                      onChange={(e) =>
                        setFormData({ ...formData, remuneration: e.target.value })
                      }
                      className="h-9 w-full border-border"
                    />
                  </div>
                </div>

                {/* Other overheads */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Other overheads
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Input
                      type="number"
                      min={0}
                      step={0.5}
                      placeholder="e.g. 8"
                      value={formData.otherOverheads}
                      onChange={(e) =>
                        setFormData({ ...formData, otherOverheads: e.target.value })
                      }
                      className="h-9 w-full border-border"
                    />
                  </div>
                </div>

                {/* Team */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Team
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Select
                      value={formData.team || "none"}
                      onValueChange={(value) =>
                        setFormData({
                          ...formData,
                          team: value === "none" ? "" : value,
                        })
                      }
                    >
                      <SelectTrigger className="h-9  w-full border-border">
                        <SelectValue placeholder="Select team" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No team</SelectItem>
                        {teamsToShow.map((team) => (
                          <SelectItem key={team} value={team}>
                            {team}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Portal User Email */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className={labelClass("portalUserEmail")}>
                      Portal Email *
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Input
                      type="email"
                      disabled={adminOnlyFields}
                      data-field="portalUserEmail"
                      placeholder="portal-login@company.com"
                      value={formData.portalUserEmail}
                      onChange={(e) => {
                        setFormData({ ...formData, portalUserEmail: e.target.value });
                        clearError("portalUserEmail");
                      }}
                      className={fieldClass("portalUserEmail")}
                    />
                    {adminOnlyFields && (
                      <p className="mt-1 text-xs text-muted-foreground">Only a company admin can change this.</p>
                    )}
                    {errors.portalUserEmail && (
                      <p className="mt-1 text-[11px] text-destructive">{errors.portalUserEmail}</p>
                    )}
                  </div>
                </div>

                {/* Portal Password */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className={labelClass("portalPassword")}>
                      Portal Password{!isEditMode ? " *" : ""}
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="relative">
                      <Input
                        type={showPortalPassword ? "text" : "password"}
                        placeholder={
                          isEditMode
                            ? "Leave blank to keep current password"
                            : "Set login password"
                        }
                        disabled={adminOnlyFields}
                        data-field="portalPassword"
                        value={formData.portalPassword}
                        onChange={(e) => {
                          setFormData({ ...formData, portalPassword: e.target.value });
                          clearError("portalPassword");
                        }}
                        className={cn(fieldClass("portalPassword"), "pr-10")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPortalPassword((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground"
                        title={showPortalPassword ? "Hide password" : "Show password"}
                        aria-label={showPortalPassword ? "Hide password" : "Show password"}
                      >
                        {showPortalPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {adminOnlyFields && (
                      <p className="mt-1 text-xs text-muted-foreground">Only a company admin can change this.</p>
                    )}
                    {errors.portalPassword && (
                      <p className="mt-1 text-[11px] text-destructive">{errors.portalPassword}</p>
                    )}
                  </div>
                </div>

                {/* Status */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Status
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Select
                      value={formData.status}
                      onValueChange={(value: any) =>
                        setFormData({ ...formData, status: value })
                      }
                    >
                      <SelectTrigger className="h-9  w-full border-border">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                        <SelectItem value="on-leave">On Leave</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Address */}
                <div className="flex items-start gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0 pt-2">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Address
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Textarea
                      placeholder="Street address"
                      value={formData.address}
                      onChange={(e) =>
                        setFormData({ ...formData, address: e.target.value })
                      }
                      className="min-h-[80px]  w-full border-border resize-none"
                    />
                  </div>
                </div>

                {/* Reporting Manager */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-32 text-muted-foreground shrink-0">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Manager
                    </span>
                    <span className="ml-auto">:</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <Popover
                      open={managerPickerOpen}
                      onOpenChange={(o) => {
                        setManagerPickerOpen(o);
                        if (!o) setManagerSearch("");
                      }}
                    >
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          role="combobox"
                          aria-expanded={managerPickerOpen}
                          className="flex h-9 w-full items-center justify-between rounded-md border border-border bg-transparent px-3 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                        >
                          <span
                            className={cn(
                              "truncate",
                              !selectedManagerName && "text-muted-foreground"
                            )}
                          >
                            {selectedManagerName || "Select reporting manager"}
                          </span>
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="start"
                        className="w-[var(--radix-popover-trigger-width)] p-0"
                      >
                        {/* Search */}
                        <div className="search-field flex items-center gap-2 border-b px-3">
                          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <input
                            autoFocus
                            value={managerSearch}
                            onChange={(e) => setManagerSearch(e.target.value)}
                            placeholder="Search employees…"
                            className="h-9 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                          />
                        </div>
                        {/* Options (fixed, scrollable height) */}
                        <div className="max-h-56 overflow-y-auto p-1">
                          <button
                            type="button"
                            onClick={() => {
                              setFormData({ ...formData, managerId: "" });
                              setManagerPickerOpen(false);
                              setManagerSearch("");
                            }}
                            className="flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
                          >
                            <span className="text-muted-foreground">No manager</span>
                            {!formData.managerId && <Check className="h-4 w-4" />}
                          </button>
                          {filteredManagers.length === 0 ? (
                            <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                              No employees found.
                            </p>
                          ) : (
                            filteredManagers.map((m) => {
                              const isSel = String(m.id) === formData.managerId;
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => {
                                    setFormData({ ...formData, managerId: String(m.id) });
                                    setManagerPickerOpen(false);
                                    setManagerSearch("");
                                  }}
                                  className={cn(
                                    "flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent",
                                    isSel && "bg-accent/50"
                                  )}
                                >
                                  <span className="truncate">{m.name}</span>
                                  {isSel && <Check className="ml-2 h-4 w-4 shrink-0" />}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t px-6 py-4 bg-card flex items-center justify-between gap-3">
            <Button
              variant="outline"
              className="px-6"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              className="px-6 bg-gray-600 hover:bg-gray-800 cursor-pointer text-white"
            >
              {isEditMode ? "Save Changes" : "Create Employee"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
