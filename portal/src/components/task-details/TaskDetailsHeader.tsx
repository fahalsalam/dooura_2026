import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AdminTask } from '@/types/adminTask';
import { Button } from '@/components/ui/button';
import { ArrowLeft, CalendarDays, UserRound, Timer, Flag } from 'lucide-react';
import { cn } from '@/lib/utils';
import { labelForAdminTaskStatus } from './taskDetailsUtils';
import { SESSION_TONE } from '@/pages/Dashboard/dashboardTheme';

interface TaskDetailsHeaderProps {
  task: AdminTask;
  onBack?: () => void;
  assigneeName?: string | null;
  trackedMinutes?: number;
}

function MetaPill({
  icon: Icon,
  toneClass,
  wellClass,
  value,
  capitalize,
}: {
  icon: typeof Flag;
  toneClass: string;
  wellClass: string;
  value: string;
  capitalize?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px]',
        wellClass
      )}
    >
      <Icon className={cn('h-3 w-3 shrink-0', toneClass)} />
      <span className={cn('font-medium', toneClass, capitalize && 'capitalize')}>{value}</span>
    </span>
  );
}

export function TaskDetailsHeader({
  task,
  onBack,
  assigneeName,
  trackedMinutes,
}: TaskDetailsHeaderProps) {
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const resolveSlot = () => document.getElementById('task-detail-header-slot');
    setHeaderSlot(resolveSlot());
    if (!resolveSlot()) {
      const id = window.setInterval(() => {
        const el = resolveSlot();
        if (el) {
          setHeaderSlot(el);
          window.clearInterval(id);
        }
      }, 50);
      const timeout = window.setTimeout(() => window.clearInterval(id), 2000);
      return () => {
        window.clearInterval(id);
        window.clearTimeout(timeout);
      };
    }
    return undefined;
  }, []);

  const dueDateLabel = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'No due date';

  if (!headerSlot) return null;

  return createPortal(
    <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto scrollbar-hide">
      {onBack && (
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 rounded-lg border border-indigo-200/70 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800/40 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
          onClick={onBack}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
      )}
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="truncate text-sm font-semibold tracking-tight text-foreground sm:text-[15px]">
          {task.title}
        </h1>
        <div className="flex flex-wrap items-center gap-1.5">
          <MetaPill
            icon={Flag}
            toneClass={SESSION_TONE.break.icon}
            wellClass={SESSION_TONE.break.well}
            value={`${task.priority}, ${labelForAdminTaskStatus(task.status)}`}
            capitalize
          />
          <MetaPill
            icon={CalendarDays}
            toneClass={SESSION_TONE.working.icon}
            wellClass={SESSION_TONE.working.well}
            value={`Due ${dueDateLabel}`}
          />
          <MetaPill
            icon={UserRound}
            toneClass={SESSION_TONE.lunch.icon}
            wellClass={SESSION_TONE.lunch.well}
            value={assigneeName?.trim() || 'Unassigned'}
          />
          <MetaPill
            icon={Timer}
            toneClass={SESSION_TONE.done.icon}
            wellClass={SESSION_TONE.done.well}
            value={`${trackedMinutes ?? 0} min tracked`}
          />
        </div>
      </div>
    </div>,
    headerSlot
  );
}
