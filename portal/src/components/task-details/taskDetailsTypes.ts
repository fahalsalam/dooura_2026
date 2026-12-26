import type { AdminTask, AdminTaskStatus } from '@/types/adminTask';
import type { RichTextAttachment } from '@/components/shared/RichTextEditor';
import type { TaskCommentItem, TaskHistoryEvent } from '@/services/task-details-service';
import type { TaskDetailSubtaskPayload } from '@/services/task-details-service';

export interface TaskDetailsPageProps {
  task: AdminTask;
  projectId?: string;
  initialHistory?: TaskHistoryEvent[];
  initialComments?: TaskCommentItem[];
  initialSubtasks?: TaskDetailSubtaskPayload[];
  onEditTask: (task: AdminTask) => void;
  onDeleteTask: (taskId: string) => void;
  onBack?: () => void;
  onStartTimer?: (taskId: string, note: string) => void;
  onPauseTimer?: (taskId: string, note: string) => void;
  onStopTimer?: (taskId: string, note: string) => void;
  onChangeTaskStatus?: (nextStatus: AdminTaskStatus) => void | Promise<void>;
}

export interface TaskAssigneeDetail {
  id?: string;
  name: string;
  email?: string | null;
  role?: string | null;
  status?: string | null;
  avatar?: string;
}

export type CommentAttachment = RichTextAttachment;

export interface TaskComment {
  id: string;
  author: string;
  authorAvatar?: string;
  content: string;
  timestamp: Date;
  isAdmin: boolean;
  attachments?: CommentAttachment[];
}

export interface TaskMeeting {
  id: string;
  title: string;
  date: string;
  time: string;
  participants: string;
  url: string;
  notes: string;
  createdAt: Date;
}
