import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TaskStatus } from "@/types/task";
import { TaskFilterStatus } from "../types";

interface TaskFilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  filterStatus: TaskFilterStatus;
  onStatusToggle: (value: TaskFilterStatus) => void;
  onClearFilters: () => void;
}

const statusOptions: { label: string; value: TaskStatus | "all" }[] = [
  { label: "All status", value: "all" },
  { label: "Backlog", value: "backlog" },
  { label: "In progress", value: "in-progress" },
  { label: "In review", value: "review" },
  { label: "Completed", value: "done" },
];

export function TaskFilterSheet({
  open,
  onOpenChange,
  searchTerm,
  onSearchChange,
  filterStatus,
  onStatusToggle,
  onClearFilters,
}: TaskFilterSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:w-[360px]">
        <SheetHeader>
          <SheetTitle>Filter tasks</SheetTitle>
          <SheetDescription>
            Refine the board by keyword or status.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="task-search">Keyword</Label>
            <Input
              id="task-search"
              placeholder="Enter a keyword..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Search cards, members, labels, and more.
            </p>
          </div>
          <div className="space-y-3">
            <Label className="text-sm font-semibold text-muted-foreground">
              Card status
            </Label>
            <div className="space-y-2">
              {statusOptions.map((option) => (
                <label
                  key={option.value}
                  className="flex items-center gap-3 rounded-lg border border-transparent px-2 py-2 text-sm hover:bg-muted/50"
                >
                  <Checkbox
                    checked={filterStatus === option.value}
                    onCheckedChange={() => onStatusToggle(option.value)}
                    className="rounded-sm"
                  />
                  <span className="capitalize text-foreground">
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                onClearFilters();
              }}
            >
              Reset filters
            </Button>
            <Button type="button" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

