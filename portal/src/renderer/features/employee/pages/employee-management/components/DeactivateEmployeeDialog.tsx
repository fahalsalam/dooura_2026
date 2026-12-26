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
import type { Employee } from "../types";

export function DeactivateEmployeeDialog({
  employee,
  busy,
  onClose,
  onConfirm,
}: {
  employee: Employee | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: (employee: Employee) => void;
}) {
  return (
    <AlertDialog open={!!employee} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Deactivate {employee?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            They will no longer be able to sign in to the portal. Their tasks and history are kept, and you can reactivate them later.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <Button variant="destructive" disabled={busy} onClick={() => employee && onConfirm(employee)}>
            {busy ? "Deactivating…" : "Deactivate"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
