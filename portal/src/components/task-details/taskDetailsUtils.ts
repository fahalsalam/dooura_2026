import type { AdminTask, AdminTaskStatus } from '@/types/adminTask';
import type { TaskMeetingItem } from '@/services/task-details-service';
import type { TaskMeeting } from './taskDetailsTypes';

export function mapMeetingItemToUi(meeting: TaskMeetingItem): TaskMeeting {
  return {
    id: meeting.id,
    title: meeting.title,
    date: meeting.meetingDate,
    time: meeting.meetingTime,
    participants: meeting.participants.map((p) => p.name).filter(Boolean).join(', '),
    url: meeting.meetingUrl,
    notes: meeting.notes,
    createdAt: meeting.createdAt,
  };
}

export const getStatusBadgeVariant = (status: string) => {
  switch (status) {
    case 'pending':
      return 'secondary';
    case 'in-progress':
      return 'default';
    case 'on-review':
      return 'secondary';
    case 're-work':
      return 'secondary';
    case 'completed':
      return 'default';
    case 'on-hold':
      return 'secondary';
    case 'cancelled':
      return 'destructive';
    default:
      return 'default';
  }
};

export const getPriorityBadgeVariant = (priority: string) => {
  switch (priority) {
    case 'urgent':
      return 'destructive';
    case 'high':
      return 'destructive';
    case 'medium':
      return 'secondary';
    case 'low':
      return 'outline';
    default:
      return 'secondary';
  }
};

export const formatDate = (date: Date | null) => {
  if (!date) return 'Not set';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

/** Whole minutes (and seconds under 5m), fixed labels: `31 m`, `5h 31m`, `45s`. */
export const formatDuration = (minutes: number) => {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0 m';
  const totalMinutes = Math.floor(minutes);
  const seconds = Math.round((minutes - totalMinutes) * 60) % 60;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  if (totalMinutes > 0) {
    return seconds > 0 && totalMinutes < 5 ? `${mins}m ${seconds}s` : `${mins} m`;
  }
  return `${seconds}s`;
};

/** Format raw milliseconds as HH:MM:SS (for the live clock) */
export const fmtMs = (ms: number): string => {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const calculateTaskAnalytics = (
  task: AdminTask | (Partial<AdminTask> & { id: string; title: string; status?: string; priority?: string })
) => {
  const now = new Date();
  const createdAt = task.createdAt != null ? new Date(task.createdAt) : now;
  let dueDate: Date | null = null;
  if (task.dueDate != null) {
    if (task.dueDate instanceof Date) dueDate = task.dueDate;
    else if (typeof (task.dueDate as { start?: Date; end?: Date }).end !== 'undefined')
      dueDate = new Date((task.dueDate as { end: Date }).end);
    else if (typeof (task.dueDate as { start?: Date; end?: Date }).start !== 'undefined')
      dueDate = new Date((task.dueDate as { start: Date }).start);
  }

  const daysSinceCreated = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
  const daysUntilDue = dueDate ? Math.floor((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : null;
  const status = (task.status ?? 'pending') as string;
  const isOverdue = dueDate && dueDate < now && status !== 'completed';

  const timeAnalytics = (task as AdminTask).timeAnalytics;
  const estimatedMinutes = task.estimatedHours != null ? task.estimatedHours * 60 : null;
  const actualMinutes = timeAnalytics?.totalTimeSpent ?? 0;
  const progressPercentage = estimatedMinutes ? Math.min(100, (actualMinutes / estimatedMinutes) * 100) : 0;

  const efficiency = timeAnalytics?.timeEfficiency ?? null;
  const isEfficient = efficiency !== null && efficiency >= 80;
  const isOverTime = efficiency !== null && efficiency < 60;

  const avgDailyProgress = daysSinceCreated > 0 ? (actualMinutes / 60) / daysSinceCreated : 0;
  const estimatedDailyGoal = estimatedMinutes ? (estimatedMinutes / 60) / (daysUntilDue ?? (daysSinceCreated || 1)) : 0;

  const statusColor =
    {
      pending: 'text-yellow-600 bg-yellow-50',
      'in-progress': 'text-indigo-600 bg-indigo-50',
      'on-review': 'text-violet-600 bg-violet-50',
      're-work': 'text-amber-600 bg-amber-50',
      completed: 'text-green-600 bg-green-50',
      'on-hold': 'text-orange-600 bg-orange-50',
      cancelled: 'text-red-600 bg-red-50',
    }[status] || 'text-muted-foreground bg-muted';

  const priorityColor =
    {
      low: 'text-green-600 bg-green-50',
      medium: 'text-indigo-600 bg-indigo-50',
      high: 'text-orange-600 bg-orange-50',
      urgent: 'text-red-600 bg-red-50',
    }[(task.priority as string) ?? 'medium'] || 'text-muted-foreground bg-muted';

  return {
    daysSinceCreated,
    daysUntilDue,
    isOverdue,
    progressPercentage,
    efficiency,
    isEfficient,
    isOverTime,
    avgDailyProgress,
    estimatedDailyGoal,
    statusColor,
    priorityColor,
    estimatedMinutes,
    actualMinutes,
  };
};

export const getPlainTextFromHtml = (value: string) =>
  value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Matches `/patchTaskStatus` via `mapAdminTaskStatusToPatchApi` (e.g. pending → to-do). */
export const TASK_STATUS_OPTIONS: { value: AdminTaskStatus; label: string }[] = [
  { value: 'pending', label: 'To-do' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'on-review', label: 'On-review' },
  { value: 're-work', label: 'Re-work' },
  { value: 'completed', label: 'Completed' },
  { value: 'on-hold', label: 'On hold' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function labelForAdminTaskStatus(status: AdminTaskStatus): string {
  return TASK_STATUS_OPTIONS.find((o) => o.value === status)?.label ?? String(status).replace(/-/g, ' ');
}
