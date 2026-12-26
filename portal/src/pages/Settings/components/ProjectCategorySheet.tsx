import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useCreateProjectCategory } from "@/hooks/useCreateProjectCategory";
import { useUpdateProjectCategory } from "@/hooks/useUpdateProjectCategory";
import type { ProjectCategoryDto } from "@/types/projectCategory";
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

type ProjectCategorySheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided, the sheet edits this category; otherwise it creates a new one. */
  category?: ProjectCategoryDto | null;
};

export function ProjectCategorySheet({
  open,
  onOpenChange,
  category,
}: ProjectCategorySheetProps) {
  const isEdit = Boolean(category);
  const createMutation = useCreateProjectCategory();
  const updateMutation = useUpdateProjectCategory();
  const [categoryName, setCategoryName] = useState("");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!open) return;
    setCategoryName(category?.categoryName ?? "");
    setIsActive(category?.isActive ?? true);
  }, [open, category]);

  const saving = createMutation.isLoading || updateMutation.isLoading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = categoryName.trim();
    if (!name) {
      toast.error("Enter a category name.");
      return;
    }

    try {
      if (isEdit && category) {
        await updateMutation.mutateAsync({
          categoryId: category.categoryId,
          body: {
            categoryId: category.categoryId,
            categoryName: name,
            categoryDetailsJson: category.categoryDetailsJson ?? "{}",
            isActive,
          },
        });
        toast.success("Category updated.");
      } else {
        await createMutation.mutateAsync({
          categoryName: name,
          categoryDetailsJson: "{}",
          isActive,
        });
        toast.success("Category created.");
      }
      onOpenChange(false);
    } catch (err: unknown) {
      toast.error(
        extractApiMessage(
          err,
          isEdit ? "Could not update category." : "Could not create category."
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
        <form onSubmit={handleSubmit} className="flex h-full flex-col overflow-hidden">
          <SheetHeader className="border-b px-6 py-4 text-left">
            <SheetTitle>{isEdit ? "Edit category" : "Add category"}</SheetTitle>
            <SheetDescription>
              {isEdit
                ? "Update this project category's name or status."
                : "Create a project category. It becomes selectable on the project form."}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
            <div className="grid gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="space-y-2">
                <Label htmlFor="catNameSheet" className="text-xs font-semibold">
                  Category name *
                </Label>
                <Input
                  id="catNameSheet"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder="e.g. Delivery, Design, Consulting"
                  className="h-10 rounded-xl text-sm"
                  autoComplete="off"
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border border-border/80 bg-muted/40 px-3 py-2">
                <div>
                  <p className="text-xs font-semibold">Active</p>
                  <p className="text-[11px] text-muted-foreground">
                    Inactive categories are hidden from the project dropdown.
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
            <Button type="button" variant="outline" className="h-9" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9"
              disabled={saving}
            >
              {saving ? "Saving…" : isEdit ? "Save changes" : "Create category"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
