import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface TimerNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionType: 'start' | 'pause' | 'stop';
  note: string;
  onNoteChange: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export function TimerNoteDialog({
  open,
  onOpenChange,
  actionType,
  note,
  onNoteChange,
  onCancel,
  onConfirm,
}: TimerNoteDialogProps) {
  const title =
    actionType === 'start'
      ? 'Start task timer'
      : actionType === 'pause'
        ? 'Pause task timer'
        : 'Stop task timer';

  const placeholder =
    actionType === 'start'
      ? 'Why are you starting this task now?'
      : actionType === 'pause'
        ? 'Why are you pausing this task?'
        : 'Why are you stopping this task?';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">
            Add a note <span className="text-destructive">*</span>
          </label>
          <Textarea
            value={note}
            onChange={(e) => onNoteChange(e.target.value)}
            placeholder={placeholder}
            rows={4}
            className="text-sm"
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" size="sm" className="h-8 text-xs" onClick={onConfirm} disabled={!note.trim()}>
            Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
