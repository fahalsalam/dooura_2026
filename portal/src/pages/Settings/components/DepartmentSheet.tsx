import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useCreateAdminDepartment } from "@/hooks/useCreateAdminDepartment";
import { useUpdateAdminDepartment } from "@/hooks/useUpdateAdminDepartment";
import type { AdminDepartmentDto } from "@/types/department";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

function extractApiMessage(err: unknown, fallback: string): string {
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
  return fallback;
}

type DepartmentSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided, the sheet edits this department; otherwise it creates a new one. */
  department?: AdminDepartmentDto | null;
};

export function DepartmentSheet({
  open,
  onOpenChange,
  department,
}: DepartmentSheetProps) {
  const isEdit = Boolean(department);
  const createMutation = useCreateAdminDepartment();
  const updateMutation = useUpdateAdminDepartment();
  const [departmentName, setDepartmentName] = useState("");
  const [isActive, setIsActive] = useState(true);

  // Prefill on open — from the department in edit mode, or blank for create.
  useEffect(() => {
    if (!open) return;
    setDepartmentName(department?.departmentName ?? "");
    setIsActive(department?.isActive ?? true);
  }, [open, department]);

  const saving = createMutation.isLoading || updateMutation.isLoading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = departmentName.trim();
    if (!name) {
      toast.error("Enter a department name.");
      return;
    }

    try {
      if (isEdit && department) {
        await updateMutation.mutateAsync({
          departmentId: department.departmentId,
          body: {
            departmentId: department.departmentId,
            departmentName: name,
            // Preserve whatever details the department already had.
            departmentDetailsJson: department.departmentDetailsJson ?? "{}",
            isActive,
          },
        });
        toast.success("Department updated.");
      } else {
        await createMutation.mutateAsync({
          departmentId: 0,
          departmentName: name,
          departmentDetailsJson: "{}",
          isActive,
        });
        toast.success("Department created.");
      }
      onOpenChange(false);
    } catch (err: unknown) {
      toast.error(
        extractApiMessage(
          err,
          isEdit ? "Could not update department." : "Could not create department."
        )
      );
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full max-w-md flex-col gap-0 border-l p-0 sm:max-w-md"
      >
        <form
          onSubmit={handleSubmit}
          className="flex h-full flex-col overflow-hidden"
        >
          <SheetHeader className="border-b px-6 py-4 text-left">
            <SheetTitle>{isEdit ? "Edit department" : "Add department"}</SheetTitle>
            <SheetDescription>
              {isEdit
                ? "Update this department's name or status."
                : "Create a department for employee assignment and reporting."}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
            <div className="grid gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="space-y-2">
                <Label htmlFor="deptNameSheet" className="text-xs font-semibold">
                  Department name *
                </Label>
                <Input
                  id="deptNameSheet"
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  placeholder="e.g. Site Operations"
                  className="h-10 rounded-xl text-sm"
                  autoComplete="off"
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border border-border/80 bg-muted/40 px-3 py-2">
                <div>
                  <p className="text-xs font-semibold">Active</p>
                  <p className="text-[11px] text-muted-foreground">
                    Inactive departments can be hidden from assignment lists.
                  </p>
                </div>
                <Switch
                  checked={isActive}
                  onCheckedChange={setIsActive}
                  aria-label="Active"
                />
              </div>
            </div>
          </div>

          <SheetFooter className="border-t bg-background px-6 py-4 sm:flex-row sm:justify-end sm:space-x-2">
            <Button
              type="button"
              variant="outline"
              className="h-9"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9"
              disabled={saving}
            >
              {saving
                ? "Saving…"
                : isEdit
                  ? "Save changes"
                  : "Create department"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
