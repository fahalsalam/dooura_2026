import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Utensils,
  Coffee,
  PencilLine,
  Building,
  Droplets,
  User,
  Heart,
  ArrowLeft,
  ChevronRight,
} from 'lucide-react';

export type TimerReason = 'lunch' | 'break' | 'other';

export interface TimerReasonPayload {
  reason: TimerReason;
  breakType?: string;
  note?: string;
}

interface TimerReasonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionType: 'pause' | 'stop';
  onConfirm: (payload: TimerReasonPayload) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const BREAK_TYPES = [
  { type: 'Restroom', icon: Building, tint: 'text-indigo-600 bg-indigo-500/10' },
  { type: 'Refreshment', icon: Droplets, tint: 'text-cyan-600 bg-cyan-500/10' },
  { type: 'Personal', icon: User, tint: 'text-violet-600 bg-violet-500/10' },
  { type: 'Wellness', icon: Heart, tint: 'text-rose-600 bg-rose-500/10' },
];

export function TimerReasonDialog({
  open,
  onOpenChange,
  actionType,
  onConfirm,
  onCancel,
  isLoading,
}: TimerReasonDialogProps) {
  const [step, setStep] = useState<'reason' | 'break' | 'note'>('reason');
  const [note, setNote] = useState('');

  // Reset whenever the dialog is (re)opened.
  useEffect(() => {
    if (open) {
      setStep('reason');
      setNote('');
    }
  }, [open]);

  const verb = actionType === 'stop' ? 'Stopping' : 'Pausing';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {step !== 'reason' && (
              <button
                type="button"
                onClick={() => setStep('reason')}
                className="rounded-md p-0.5 text-muted-foreground hover:bg-muted"
                title="Back"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            {step === 'reason'
              ? `${verb} this task — why?`
              : step === 'break'
                ? 'What kind of break?'
                : 'Add a note'}
          </DialogTitle>
        </DialogHeader>

        {/* Step 1 — reason */}
        {step === 'reason' && (
          <div className="space-y-2">
            <ReasonRow
              icon={Utensils}
              tint="text-amber-600 bg-amber-500/10"
              title="Lunch"
              subtitle="Stops your work time, starts your lunch timer"
              onClick={() => onConfirm({ reason: 'lunch' })}
              hasNext={false}
            />
            <ReasonRow
              icon={Coffee}
              tint="text-orange-600 bg-orange-500/10"
              title="Break"
              subtitle="Stops your work time, starts your break timer"
              onClick={() => setStep('break')}
              hasNext
            />
            <ReasonRow
              icon={PencilLine}
              tint="text-indigo-600 bg-indigo-500/10"
              title="Other"
              subtitle="Just add a note — no lunch or break"
              onClick={() => setStep('note')}
              hasNext
            />
          </div>
        )}

        {/* Step 2a — break type */}
        {step === 'break' && (
          <div className="grid grid-cols-2 gap-2">
            {BREAK_TYPES.map((b) => (
              <button
                key={b.type}
                type="button"
                disabled={isLoading}
                onClick={() => onConfirm({ reason: 'break', breakType: b.type })}
                className="flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted disabled:opacity-60"
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${b.tint}`}>
                  <b.icon className="h-4 w-4" />
                </span>
                <span className="text-sm font-medium text-foreground">{b.type}</span>
              </button>
            ))}
          </div>
        )}

        {/* Step 2b — other note */}
        {step === 'note' && (
          <div className="space-y-2">
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={`Why are you ${actionType === 'stop' ? 'stopping' : 'pausing'} this task?`}
              rows={4}
              className="text-sm"
            />
            <DialogFooter>
              <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={onCancel}>
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-8 text-xs"
                disabled={!note.trim() || isLoading}
                onClick={() => onConfirm({ reason: 'other', note: note.trim() })}
              >
                Confirm
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReasonRow({
  icon: Icon,
  tint,
  title,
  subtitle,
  onClick,
  hasNext,
}: {
  icon: typeof Coffee;
  tint: string;
  title: string;
  subtitle: string;
  onClick: () => void;
  hasNext: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted"
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tint}`}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{title}</span>
        <span className="block text-[11px] text-muted-foreground">{subtitle}</span>
      </span>
      {hasNext && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
    </button>
  );
}
