import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useTimerContext } from '@/context/TimerContext';
import type { AdminTask } from '@/types/adminTask';
import {
  taskDetailsApi,
  computeSubtaskTimers,
  totalCompletedTimerMsFromLogs,
} from '@/services/task-details-service';
import type { TaskTimerLogItem, TaskDetailSubtaskPayload, SubtaskTimerState } from '@/services/task-details-service';
import { apiService } from '@/services/api';
import { ToastService } from '@/services/toast-service';
import { useSessionContext } from '@/context/SessionContext';
import type { TimerReasonPayload } from './TimerReasonDialog';
import type {
  TaskDetailsPageProps,
  TaskComment,
  TaskMeeting,
  CommentAttachment,
} from './taskDetailsTypes';
import {
  mapMeetingItemToUi,
  calculateTaskAnalytics,
  getPlainTextFromHtml,
} from './taskDetailsUtils';
import { useAppDispatch } from "@/store/hooks";
import {
  clearTaskTimerSnapshot,
  upsertTaskTimerSnapshot,
} from "@/store/taskDetailsTimerSlice";
import { useUsers } from "@/contexts/UsersContext";
import { extractMentions } from "@/lib/mentions";
import { uploadFile, deleteFile } from "@/services/fileService";
import { FILE_SCOPE } from "@/types/file";
import { useProjectAssignedUsersQuery } from "@/renderer/features/project-management/api/hooks";

export function useTaskDetailsPage({
  task,
  projectId,
  initialComments,
  initialSubtasks,
  onEditTask,
  onDeleteTask,
  onStartTimer,
  onPauseTimer,
  onStopTimer,
}: TaskDetailsPageProps) {
  const dispatch = useAppDispatch();
  const { users, loadUsers } = useUsers();
  // Session lunch/break controls — pausing a task for lunch/break drives these so
  // the Working / Lunch / Break counters (header + dashboard) update in sync.
  const {
    currentState: sessionState,
    startBreak: sessionStartBreak,
    startLunch: sessionStartLunch,
    endCurrentEntry: sessionEndEntry,
  } = useSessionContext();
  useEffect(() => {
    loadUsers();
  }, [loadUsers]);
  const currentUserName = useMemo(() => {
    const raw = apiService.getUserData()?.userName;
    return raw?.trim() || 'You';
  }, []);

  const [newComment, setNewComment] = useState('');
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [pendingCommentAttachments, setPendingCommentAttachments] = useState<CommentAttachment[]>([]);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [meetingTitle, setMeetingTitle] = useState(`Task sync: ${task.title}`);
  const [meetingDate, setMeetingDate] = useState('');
  const [meetingTime, setMeetingTime] = useState('');
  const [selectedMeetingParticipantIds, setSelectedMeetingParticipantIds] = useState<number[]>([]);
  const [meetingUrl, setMeetingUrl] = useState('');
  const [meetingNotes, setMeetingNotes] = useState('');
  const [isMeetingDialogOpen, setIsMeetingDialogOpen] = useState(false);

  const resolvedProjectId =
    projectId ?? (task as AdminTask & { projectId?: string }).projectId;
  const {
    data: projectParticipants = [],
    isLoading: projectParticipantsLoading,
  } = useProjectAssignedUsersQuery(
    resolvedProjectId != null ? String(resolvedProjectId) : undefined
  );
  const [meetings, setMeetings] = useState<TaskMeeting[]>([]);
  const [meetingsLoading, setMeetingsLoading] = useState(false);
  const [meetingsLoaded, setMeetingsLoaded] = useState(false);
  // The API keys everything by the company's task number; `task.id` can be the database row id.
  const businessTaskId = Number((task as AdminTask & { patchTaskId?: string }).patchTaskId ?? task.id);
  const [timeLogs, setTimeLogs] = useState<TaskTimerLogItem[]>([]);
  const [timeLogsLoading, setTimeLogsLoading] = useState(false);
  const [timeLogsLoaded, setTimeLogsLoaded] = useState(false);
  // Interactive subtasks: local, optimistic copy of the prop list so a status
  // toggle reflects instantly, then reconciles with the server's echo.
  const [subtasks, setSubtasks] = useState<TaskDetailSubtaskPayload[]>(initialSubtasks ?? []);
  const [subtaskBusyId, setSubtaskBusyId] = useState<string | null>(null);
  useEffect(() => { setSubtasks(initialSubtasks ?? []); }, [initialSubtasks]);
  const [timerNoteDialogOpen, setTimerNoteDialogOpen] = useState(false);
  const [timerActionType, setTimerActionType] = useState<'start' | 'pause' | 'stop'>('start');
  const [timerActionNote, setTimerActionNote] = useState('');
  const [timerReasonDialogOpen, setTimerReasonDialogOpen] = useState(false);
  const [timerReasonAction, setTimerReasonAction] = useState<'pause' | 'stop'>('pause');
  // When we stop a task that's already paused for break/lunch, the note dialog
  // collects the typed reason; this flag remembers to also end the session break
  // on confirm so the break/lunch counter isn't left running.
  const [stopEndsBreak, setStopEndsBreak] = useState(false);
  // Attachment URLs used to be object URLs that needed revoking on unmount.
  // They are now real stored-file URLs from the API, so there is nothing to
  // revoke — revoking them would be a no-op at best.

  useEffect(() => {
    if (!initialComments) return;
    const mappedInitialComments: TaskComment[] = initialComments.map((c) => ({
      id: c.id,
      author: c.author,
      authorAvatar: c.authorAvatar,
      content: c.contentHtml || c.contentText,
      timestamp: c.timestamp,
      isAdmin: c.isAdmin,
      attachments: (c.attachments || []).map((a) => ({
        id: a.id,
        name: a.fileName,
        type: a.fileType,
        url: a.fileUrl,
        isImage: a.fileType?.startsWith('image/') ?? false,
      })),
    }));
    setComments(mappedInitialComments);
    setCommentsLoaded(true);
  }, [initialComments]);

  const timerCtx = useTimerContext();
  const timerExists = timerCtx.hasTimer(task.id);
  const timerRunning = timerCtx.isRunning(task.id);
  const timerPaused = timerExists && !timerRunning;

  const [, setTick] = useState(0);
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const liveElapsedMs = timerCtx.getElapsedMs(task.id);
  const liveElapsedMinutes = Math.floor(liveElapsedMs / 60000);
  const liveElapsedSeconds = Math.floor(liveElapsedMs / 1000);
  const liveElapsedMsRounded = liveElapsedSeconds * 1000;

  useEffect(() => {
    dispatch(
      upsertTaskTimerSnapshot({
        taskId: task.id,
        liveElapsedMs: liveElapsedMsRounded,
        liveElapsedMinutes,
        timerRunning,
        timerPaused,
        updatedAt: Date.now(),
      })
    );
  }, [
    dispatch,
    liveElapsedMinutes,
    liveElapsedMsRounded,
    task.id,
    timerPaused,
    timerRunning,
  ]);

  useEffect(() => {
    return () => {
      dispatch(clearTaskTimerSnapshot(task.id));
    };
  }, [dispatch, task.id]);

  const analytics = useMemo(() => calculateTaskAnalytics(task), [task]);

  /**
   * Total spent = completed pause/stop legs + current open live segment only.
   * Do NOT add full `liveElapsedMs` on top of API `totalTimeSpent` — that double-counts
   * accumulated pause legs after pause/resume or when navigating back (logs refresh).
   */
  const totalSpentMs = useMemo(() => {
    const active = timerCtx.timers.find((t) => t.taskId === task.id);
    const openLiveMs =
      active?.running && active.startedAtMs != null
        ? Math.max(0, Date.now() - active.startedAtMs)
        : 0;

    if (timeLogsLoaded) {
      // Prefer log-derived completed legs (clamped) — same source as Time Logs tab.
      return totalCompletedTimerMsFromLogs(timeLogs) + openLiveMs;
    }

    // Logs not loaded yet: API minutes + open live only (not accumulated session).
    return analytics.actualMinutes * 60_000 + openLiveMs;
  }, [analytics.actualMinutes, task.id, timeLogs, timeLogsLoaded, timerCtx.timers, liveElapsedMs]);
  const totalTimeMinutes = totalSpentMs / 60_000;
  const totalProgressPct = analytics.estimatedMinutes
    ? Math.min(100, (totalTimeMinutes / analytics.estimatedMinutes) * 100)
    : analytics.progressPercentage;

  const hasValidMeetingUrl = useMemo(() => {
    if (!meetingUrl.trim()) return false;
    try {
      const parsed = new URL(meetingUrl.trim());
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, [meetingUrl]);

  const resetMeetingForm = useCallback(() => {
    setMeetingTitle(`Task sync: ${task.title}`);
    setMeetingDate('');
    setMeetingTime('');
    setSelectedMeetingParticipantIds([]);
    setMeetingUrl('');
    setMeetingNotes('');
  }, [task.title]);

  const handleSaveMeeting = useCallback(() => {
    if (!meetingTitle.trim() || !meetingDate || !meetingTime) return;
    const numericTaskId = businessTaskId;
    const numericProjectId = Number(resolvedProjectId ?? 0);
    if (!Number.isFinite(numericTaskId) || numericTaskId <= 0) {
      ToastService.error({ title: 'Invalid task ID', description: 'Cannot create meeting.' });
      return;
    }
    if (!Number.isFinite(numericProjectId) || numericProjectId <= 0) {
      ToastService.error({ title: 'Invalid project ID', description: 'Cannot create meeting.' });
      return;
    }

    const participants = projectParticipants
      .filter((user) => selectedMeetingParticipantIds.includes(user.id))
      .map((user) => ({ userId: user.id, name: user.name }));
    const participantNames = participants.map((p) => p.name).filter(Boolean).join(', ');

    taskDetailsApi
      .postTaskMeeting({
        taskId: numericTaskId,
        projectId: numericProjectId,
        title: meetingTitle.trim(),
        meetingDate: new Date(meetingDate).toISOString(),
        meetingTime: meetingTime.trim(),
        meetingUrl: hasValidMeetingUrl ? meetingUrl.trim() : '',
        notes: meetingNotes.trim(),
        participants,
      })
      .then((savedMeeting) => {
        // POST responses often omit participant names / title; prefer form values
        // when mapped fields are empty so the list matches the GET format.
        const fromApi = savedMeeting ? mapMeetingItemToUi(savedMeeting) : null;
        const nextMeeting: TaskMeeting = {
          id: fromApi?.id || `meeting-${Date.now()}`,
          title: fromApi?.title?.trim() || meetingTitle.trim(),
          date: fromApi?.date?.trim() || meetingDate,
          time: fromApi?.time?.trim() || meetingTime.trim(),
          participants: fromApi?.participants?.trim() || participantNames,
          url: fromApi?.url?.trim() || (hasValidMeetingUrl ? meetingUrl.trim() : ''),
          notes: fromApi?.notes?.trim() || meetingNotes.trim(),
          createdAt: fromApi?.createdAt ?? new Date(),
        };
        setMeetings((prev) => [nextMeeting, ...prev]);
        setIsMeetingDialogOpen(false);
        resetMeetingForm();
      })
      .catch((error) => {
        console.error('Failed to post meeting:', error);
        ToastService.error({
          title: 'Failed to add meeting',
          description: error instanceof Error ? error.message : 'Unable to add meeting.',
        });
      });
  }, [
    meetingTitle,
    meetingDate,
    meetingTime,
    selectedMeetingParticipantIds,
    projectParticipants,
    meetingUrl,
    meetingNotes,
    hasValidMeetingUrl,
    task,
    resolvedProjectId,
    resetMeetingForm,
  ]);

  useEffect(() => {
    if (activeTab !== 'meeting' || meetingsLoaded || !task.id) return;
    const numericProjectId = Number(projectId ?? (task as AdminTask & { projectId?: string }).projectId ?? 0);
    if (!Number.isFinite(numericProjectId) || numericProjectId <= 0) return;

    setMeetingsLoading(true);
    taskDetailsApi
      .getTaskMeetings(numericProjectId)
      .then((apiMeetings) => {
        setMeetings(apiMeetings.map(mapMeetingItemToUi));
      })
      .catch((error) => {
        console.error('Failed to load meetings:', error);
        ToastService.error({
          title: 'Failed to load meetings',
          description: error instanceof Error ? error.message : 'Unable to fetch meetings.',
        });
      })
      .finally(() => {
        setMeetingsLoading(false);
        setMeetingsLoaded(true);
      });
  }, [activeTab, meetingsLoaded, task, projectId]);

  // Load the raw timer log once the task is known — powers both the Time Logs
  // tab and the Time Analytics panel (sessions / avg / efficiency).
  useEffect(() => {
    if (timeLogsLoaded || !task.id) return;
    const numericTaskId = Number(
      (task as AdminTask & { patchTaskId?: string }).patchTaskId ?? task.id
    );
    const numericProjectId = Number(projectId ?? (task as AdminTask & { projectId?: string }).projectId ?? 0);
    if (!Number.isFinite(numericTaskId) || numericTaskId <= 0) return;
    if (!Number.isFinite(numericProjectId) || numericProjectId <= 0) return;

    setTimeLogsLoading(true);
    taskDetailsApi
      .getTaskTimerLog(numericTaskId, numericProjectId)
      .then((logs) => setTimeLogs(logs))
      .catch((error) => {
        console.error('Failed to load time logs:', error);
        ToastService.error({
          title: 'Failed to load time logs',
          description: error instanceof Error ? error.message : 'Unable to fetch time logs.',
        });
      })
      .finally(() => {
        setTimeLogsLoading(false);
        setTimeLogsLoaded(true);
      });
  }, [timeLogsLoaded, task, projectId]);

  // Real Time Analytics derived from the timer log. Each pause/stop row is one
  // completed work session (startTime → endTime); avg + efficiency follow.
  const timeAnalyticsLive = useMemo(() => {
    const fmt = (ms: number): string => {
      const sec = Math.max(0, Math.round(ms / 1000));
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const sTail = sec % 60;
      if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
      if (m > 0) return sTail > 0 ? `${m}m ${sTail}s` : `${m}m`;
      return `${sTail}s`;
    };
    const completed = timeLogs.filter((l) => {
      const a = l.action.toLowerCase();
      return a === 'pause' || a === 'stop';
    });
    // Use clamped leg math so inflated backend startTime values don't skew analytics.
    const totalMs = totalCompletedTimerMsFromLogs(timeLogs);
    const sessions = completed.length;
    const avgMs = sessions > 0 ? totalMs / sessions : 0;
    const totalMin = totalMs / 60000;
    const estMin = analytics.estimatedMinutes || 0;
    const efficiencyPct = estMin > 0 && totalMin > 0 ? Math.round((totalMin / estMin) * 100) : null;
    return {
      ready: timeLogsLoaded,
      sessions,
      avgLabel: fmt(avgMs),
      totalLabel: fmt(totalMs),
      efficiencyPct,
    };
  }, [timeLogs, timeLogsLoaded, analytics]);

  useEffect(() => {
    if (activeTab !== 'comments' || commentsLoaded || !task.id || initialComments !== undefined) return;
    const numericTaskId = businessTaskId;
    const numericProjectId = Number(projectId ?? (task as AdminTask & { projectId?: string }).projectId ?? 0);
    if (!Number.isFinite(numericTaskId) || numericTaskId <= 0) return;
    if (!Number.isFinite(numericProjectId) || numericProjectId <= 0) return;

    setCommentsLoading(true);
    taskDetailsApi
      .getTaskComments(numericTaskId, numericProjectId)
      .then((apiComments) => {
        const mapped: TaskComment[] = apiComments.map((c) => ({
          id: c.id,
          author: c.author,
          authorAvatar: c.authorAvatar,
          content: c.contentHtml || c.contentText,
          timestamp: c.timestamp,
          isAdmin: c.isAdmin,
          attachments: (c.attachments || []).map((a) => ({
            id: a.id,
            name: a.fileName,
            type: a.fileType,
            url: a.fileUrl,
            isImage: a.fileType?.startsWith('image/') ?? false,
          })),
        }));
        setComments(mapped);
      })
      .catch((error) => {
        console.error('Failed to load task comments:', error);
        ToastService.error({
          title: 'Failed to load comments',
          description: error instanceof Error ? error.message : 'Unable to fetch comments.',
        });
      })
      .finally(() => {
        setCommentsLoading(false);
        setCommentsLoaded(true);
      });
  }, [activeTab, commentsLoaded, task.id, projectId, task, initialComments]);

  const handleAddComment = useCallback(() => {
    const plainText = getPlainTextFromHtml(newComment);
    if (plainText || pendingCommentAttachments.length > 0) {
      const numericTaskId = businessTaskId;
      const numericProjectId = Number(projectId ?? (task as AdminTask & { projectId?: string }).projectId ?? 0);
      if (!Number.isFinite(numericTaskId) || numericTaskId <= 0) {
        ToastService.error({ title: 'Invalid task ID', description: 'Cannot post comment.' });
        return;
      }
      if (!Number.isFinite(numericProjectId) || numericProjectId <= 0) {
        ToastService.error({ title: 'Invalid project ID', description: 'Cannot post comment.' });
        return;
      }
      // attachment.url is now the stored file's real URL (see
      // handleAttachCommentFiles), so the saved comment links to something that
      // still resolves for other users and after a refresh.
      const attachmentsPayload = pendingCommentAttachments.map((attachment) => ({
        fileName: attachment.name,
        fileType: attachment.type || 'application/octet-stream',
        fileUrl: attachment.url,
        fileSizeBytes: 0,
      }));

      const optimisticComment: TaskComment = {
        id: Date.now().toString(),
        author: currentUserName,
        authorAvatar: undefined,
        content: newComment,
        timestamp: new Date(),
        isAdmin: true,
        attachments: pendingCommentAttachments,
      };
      setComments((prev) => [optimisticComment, ...prev]);
      setNewComment('');
      setPendingCommentAttachments([]);

      taskDetailsApi
        .postTaskComment({
          taskId: numericTaskId,
          projectId: numericProjectId,
          contentHtml: optimisticComment.content,
          contentText: plainText,
          mentions: extractMentions(plainText, users),
          attachments: attachmentsPayload,
        })
        .then((savedComment) => {
          if (!savedComment) return;
          const contentFromServer = savedComment.contentHtml || savedComment.contentText;
          const normalizedServerAuthor = savedComment.author?.trim().toLowerCase();
          const shouldUseFallbackAuthor =
            !savedComment.author?.trim() ||
            normalizedServerAuthor === 'user' ||
            normalizedServerAuthor === 'admin user';
          const mappedSaved: TaskComment = {
            id: savedComment.id,
            author: shouldUseFallbackAuthor ? optimisticComment.author : savedComment.author,
            authorAvatar: savedComment.authorAvatar,
            content: contentFromServer || optimisticComment.content,
            timestamp: savedComment.timestamp,
            isAdmin: savedComment.isAdmin,
            attachments: (savedComment.attachments || []).map((a) => ({
              id: a.id,
              name: a.fileName,
              type: a.fileType,
              url: a.fileUrl,
              isImage: a.fileType?.startsWith('image/') ?? false,
            })),
          };
          setComments((prev) => (prev.length === 0 ? [mappedSaved] : [mappedSaved, ...prev.slice(1)]));
        })
        .catch((error) => {
          console.error('Failed to post comment:', error);
          ToastService.error({
            title: 'Comment not saved',
            description: error instanceof Error ? error.message : 'Unable to save comment.',
          });
        });
    }
  }, [newComment, pendingCommentAttachments, task.id, projectId, task, currentUserName]);

  /**
   * Uploads each picked file to storage BEFORE the comment is posted, so the
   * attachment carries a real, durable URL. It used to be an object URL, which
   * only worked in the uploading tab and died on refresh — the comment row was
   * saved with a link nobody else could open.
   *
   * The stored file id is kept as the attachment id so removing a pending
   * attachment can delete the uploaded blob instead of orphaning it.
   */
  const handleAttachCommentFiles = useCallback(
    async (files: FileList) => {
      const chosen = Array.from(files);
      if (chosen.length === 0) return;

      const numericTaskId = businessTaskId;
      const entityId = Number.isFinite(numericTaskId) && numericTaskId > 0 ? numericTaskId : null;

      setIsUploadingAttachment(true);
      try {
        for (const file of chosen) {
          try {
            const stored = await uploadFile(file, FILE_SCOPE.TaskAttachment, entityId);
            setPendingCommentAttachments((prev) => [
              ...prev,
              {
                id: String(stored.fileId),
                name: stored.originalName,
                type: stored.contentType,
                url: stored.readUrl,
                isImage: stored.contentType.startsWith('image/'),
              } satisfies CommentAttachment,
            ]);
          } catch (error) {
            ToastService.error({
              title: `Could not attach "${file.name}"`,
              description: attachmentErrorMessage(error),
            });
          }
        }
      } finally {
        setIsUploadingAttachment(false);
      }
    },
    [businessTaskId]
  );

  /**
   * Drops a pending attachment AND deletes the file that was already uploaded
   * for it — otherwise changing your mind before posting would leave an
   * unreferenced blob in storage forever.
   */
  const removePendingAttachment = useCallback((attachmentId: string) => {
    setPendingCommentAttachments((prev) => prev.filter((a) => a.id !== attachmentId));

    const fileId = Number(attachmentId);
    if (Number.isFinite(fileId) && fileId > 0) {
      void deleteFile(fileId).catch(() => {
        /* best-effort: the attachment is already off the comment either way */
      });
    }
  }, []);

  const handleEdit = useCallback(() => {
    onEditTask(task);
  }, [onEditTask, task]);

  const handleDelete = useCallback(() => {
    onDeleteTask(task.id);
  }, [onDeleteTask, task.id]);

  const openTimerNoteDialog = useCallback(
    (action: 'start' | 'pause' | 'stop') => {
      const onBreakOrLunch = sessionState === 'break' || sessionState === 'lunch';

      if (action === 'start') {
        // Resuming a task that was paused for lunch/break → end the break AND resume
        // the task together, so working time + task time stay in sync (no orphaned break).
        if (onBreakOrLunch) {
          void (async () => {
            try {
              await sessionEndEntry();
            } catch {
              /* the header can still end it */
            }
            onStartTimer?.(task.id, 'Resumed after break');
            ToastService.success({
              title: 'Back to work',
              description: 'Your break/lunch ended and the task timer resumed.',
            });
          })();
          return;
        }
        setTimerActionType('start');
        setTimerActionNote('');
        setTimerNoteDialogOpen(true);
        return;
      }

      if (action === 'stop') {
        // Already paused (e.g. paused for break/lunch) → don't re-ask the
        // Lunch/Break/Other picker (there's no running work time to bucket), but
        // still require a typed reason + confirmation before stopping. On confirm
        // we also end any active break/lunch so the session isn't left hanging.
        if (!timerRunning) {
          setStopEndsBreak(onBreakOrLunch);
          setTimerActionType('stop');
          setTimerActionNote('');
          setTimerNoteDialogOpen(true);
          return;
        }
        // Running → ask why (Lunch / Break / Other).
        setTimerReasonAction('stop');
        setTimerReasonDialogOpen(true);
        return;
      }

      // pause — only offered while running → ask why.
      setTimerReasonAction('pause');
      setTimerReasonDialogOpen(true);
    },
    [sessionState, sessionEndEntry, onStartTimer, onStopTimer, timerRunning, task.id]
  );

  const handleConfirmTimerAction = useCallback(() => {
    const note = timerActionNote.trim();
    if (!note) return;
    if (timerActionType === 'start') {
      onStartTimer?.(task.id, note);
    } else if (timerActionType === 'pause') {
      onPauseTimer?.(task.id, note);
    } else {
      onStopTimer?.(task.id, note);
      // Stopping a task that was paused for break/lunch → end the session break
      // too, so the Working/Lunch/Break counters don't keep counting the break.
      if (stopEndsBreak) {
        void (async () => {
          try {
            await sessionEndEntry();
          } catch {
            /* the header can still end it */
          }
        })();
      }
      ToastService.success({ title: 'Task stopped' });
    }
    setStopEndsBreak(false);
    setTimerNoteDialogOpen(false);
    setTimerActionNote('');
  }, [
    timerActionNote,
    timerActionType,
    onStartTimer,
    onPauseTimer,
    onStopTimer,
    task.id,
    stopEndsBreak,
    sessionEndEntry,
  ]);

  // Pause/Stop the task with a reason. Lunch/Break also start the matching session
  // timer so Working / Lunch / Break counters update everywhere.
  const handleTimerReasonConfirm = useCallback(
    async (payload: TimerReasonPayload) => {
      const doTimer = timerReasonAction === 'stop' ? onStopTimer : onPauseTimer;
      let note: string;
      if (payload.reason === 'lunch') note = 'Lunch break';
      else if (payload.reason === 'break') note = `Break — ${payload.breakType ?? ''}`.trim();
      else note = payload.note || (timerReasonAction === 'stop' ? 'Stopped' : 'Paused');

      // 1. Pause/stop the task timer.
      doTimer?.(task.id, note);
      setTimerReasonDialogOpen(false);

      // 2. Move the session time into the right bucket (working → lunch/break).
      try {
        if (payload.reason === 'lunch') {
          await sessionStartLunch();
          ToastService.success({
            title: 'Lunch started',
            description: 'Work time is paused — your lunch timer is now counting.',
          });
        } else if (payload.reason === 'break') {
          await sessionStartBreak(`Started ${(payload.breakType ?? 'break').toLowerCase()} break`);
          ToastService.success({
            title: 'Break started',
            description: `${payload.breakType ?? 'Break'} — work time paused, break timer counting.`,
          });
        }
      } catch (error) {
        ToastService.error({
          title: 'Could not switch the session timer',
          description:
            error instanceof Error ? error.message : 'The task was paused; try starting the break from the header.',
        });
      }
    },
    [timerReasonAction, onPauseTimer, onStopTimer, task.id, sessionStartLunch, sessionStartBreak]
  );

  const taskAny = task as AdminTask & {
    assignee?:
      | {
          id?: string | number;
          name?: string;
          email?: string;
          role?: string;
          status?: string;
          avatar?: string;
        }
      | Array<{
          id?: string | number;
          name?: string;
          email?: string;
          role?: string;
          status?: string;
          avatar?: string;
        }>;
    notes?: string;
  };
  const createdByName = taskAny.createdByName ?? 'Team';
  const assigneeName =
    taskAny.assigneeName ?? (Array.isArray(taskAny.assignee) ? taskAny.assignee[0]?.name : taskAny.assignee?.name) ?? null;
  const updatedAtSafe = taskAny.updatedAt
    ? taskAny.updatedAt instanceof Date
      ? taskAny.updatedAt
      : new Date(taskAny.updatedAt)
    : taskAny.dueDate
      ? new Date(taskAny.dueDate as unknown as string | number | Date)
      : new Date();
  const descriptionDisplay = task.description || 'No description provided.';

  // ── Per-subtask timers (B3) ───────────────────────────────────────────────
  // Roll the task timer log up per subtask; tick every second while one runs.
  const subtaskTimers = useMemo(() => computeSubtaskTimers(timeLogs), [timeLogs]);
  const anySubtaskRunning = useMemo(
    () => Array.from(subtaskTimers.values()).some((t) => t.running),
    [subtaskTimers],
  );
  const [subtaskNowMs, setSubtaskNowMs] = useState<number>(() => Date.now());
  const [subtaskTimerBusyId, setSubtaskTimerBusyId] = useState<string | null>(null);
  useEffect(() => {
    if (!anySubtaskRunning) return;
    const id = setInterval(() => setSubtaskNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [anySubtaskRunning]);

  const resolveTaskProjectIds = useCallback((): { taskId: number; projectId: number } | null => {
    const t = Number((task as AdminTask & { patchTaskId?: string }).patchTaskId ?? task.id);
    const p = Number(projectId ?? (task as AdminTask & { projectId?: string }).projectId ?? 0);
    if (!Number.isFinite(t) || t <= 0 || !Number.isFinite(p) || p <= 0) return null;
    return { taskId: t, projectId: p };
  }, [task, projectId]);

  const reloadTimeLogs = useCallback(async () => {
    const ids = resolveTaskProjectIds();
    if (!ids) return;
    try {
      const logs = await taskDetailsApi.getTaskTimerLog(ids.taskId, ids.projectId);
      setTimeLogs(logs);
    } catch { /* non-fatal */ }
  }, [resolveTaskProjectIds]);

  // A stopped or paused session is only counted once it is in the log, so read the log again.
  const wasRunningRef = useRef(timerRunning);
  useEffect(() => {
    if (wasRunningRef.current && !timerRunning) void reloadTimeLogs();
    wasRunningRef.current = timerRunning;
  }, [timerRunning, reloadTimeLogs]);

  const postSubtaskTimer = useCallback(async (
    subtaskId: string,
    action: 'start' | 'stop',
    anchorMs?: number | null,
  ) => {
    const ids = resolveTaskProjectIds();
    if (!ids) {
      ToastService.error({ title: 'Cannot track subtask', description: 'Invalid task or project id.' });
      return;
    }
    const now = new Date();
    const nowIso = now.toISOString();
    setSubtaskTimerBusyId(subtaskId);
    try {
      await taskDetailsApi.postTaskTimerAction({
        taskId: ids.taskId,
        projectId: ids.projectId,
        action,
        note: '',
        occurredAt: nowIso,
        startTime: action === 'start' ? nowIso : new Date(anchorMs ?? now.getTime()).toISOString(),
        endTime: action === 'stop' ? nowIso : null,
        subtaskId,
      });
      await reloadTimeLogs();
    } catch (e) {
      ToastService.error({
        title: 'Subtask timer failed',
        description: e instanceof Error ? e.message : 'Please try again.',
      });
    } finally {
      setSubtaskTimerBusyId(null);
    }
  }, [resolveTaskProjectIds, reloadTimeLogs]);

  const handleStartSubtaskTimer = useCallback((subtaskId: string) => {
    // One running subtask timer at a time — block if another is already running.
    const running = Array.from(subtaskTimers.entries()).find(([, t]) => t.running);
    if (running && running[0] !== subtaskId) {
      ToastService.error({
        title: 'Another subtask timer is running',
        description: 'Stop it before starting a new one.',
      });
      return;
    }
    void postSubtaskTimer(subtaskId, 'start');
  }, [subtaskTimers, postSubtaskTimer]);

  const handleStopSubtaskTimer = useCallback((subtaskId: string) => {
    const t = subtaskTimers.get(subtaskId);
    void postSubtaskTimer(subtaskId, 'stop', t?.anchorMs ?? null);
  }, [subtaskTimers, postSubtaskTimer]);

  // Toggle a subtask's completed flag — optimistic UI, then reconcile with the
  // server's authoritative subtask list (or revert on failure).
  const handleToggleSubtask = useCallback(async (subtaskId: string, completed: boolean) => {
    const numericTaskId = businessTaskId;
    const numericProjectId = Number(projectId ?? (task as AdminTask & { projectId?: string }).projectId ?? 0);
    if (!Number.isFinite(numericTaskId) || numericTaskId <= 0 ||
        !Number.isFinite(numericProjectId) || numericProjectId <= 0) {
      ToastService.error({ title: 'Cannot update subtask', description: 'Invalid task or project id.' });
      return;
    }
    setSubtaskBusyId(subtaskId);
    setSubtasks((prev) => prev.map((st) =>
      st.id === subtaskId ? { ...st, completed, status: completed ? 'done' : 'to-do' } : st));
    try {
      const updated = await taskDetailsApi.setSubtaskCompleted({
        taskId: numericTaskId, projectId: numericProjectId, subtaskId, completed,
      });
      if (updated.length) setSubtasks(updated);
    } catch (e) {
      setSubtasks((prev) => prev.map((st) =>
        st.id === subtaskId ? { ...st, completed: !completed, status: !completed ? 'done' : 'to-do' } : st));
      ToastService.error({
        title: 'Failed to update subtask',
        description: e instanceof Error ? e.message : 'Please try again.',
      });
    } finally {
      setSubtaskBusyId(null);
    }
  }, [task, projectId]);

  return {
    activeTab,
    setActiveTab,
    newComment,
    setNewComment,
    comments,
    pendingCommentAttachments,
    isUploadingAttachment,
    commentsLoading,
    meetingTitle,
    setMeetingTitle,
    meetingDate,
    setMeetingDate,
    meetingTime,
    setMeetingTime,
    projectParticipants,
    projectParticipantsLoading,
    selectedMeetingParticipantIds,
    setSelectedMeetingParticipantIds,
    meetingUrl,
    setMeetingUrl,
    meetingNotes,
    setMeetingNotes,
    isMeetingDialogOpen,
    setIsMeetingDialogOpen,
    meetings,
    meetingsLoading,
    timeLogs,
    timeLogsLoading,
    timeAnalyticsLive,
    timerNoteDialogOpen,
    setTimerNoteDialogOpen,
    timerActionType,
    timerActionNote,
    setTimerActionNote,
    timerReasonDialogOpen,
    setTimerReasonDialogOpen,
    timerReasonAction,
    handleTimerReasonConfirm,
    timerRunning,
    timerPaused,
    liveElapsedMs,
    liveElapsedMinutes,
    analytics,
    totalTimeMinutes,
    totalProgressPct,
    hasValidMeetingUrl,
    resetMeetingForm,
    handleSaveMeeting,
    handleAddComment,
    handleAttachCommentFiles,
    removePendingAttachment,
    handleEdit,
    handleDelete,
    openTimerNoteDialog,
    handleConfirmTimerAction,
    createdByName,
    assigneeName,
    updatedAtSafe,
    descriptionDisplay,
    subtasks,
    subtaskBusyId,
    handleToggleSubtask,
    subtaskTimers,
    subtaskNowMs,
    subtaskTimerBusyId,
    handleStartSubtaskTimer,
    handleStopSubtaskTimer,
    taskAny,
  };
}

/** Surfaces the API's rejection reason (size cap, unsupported type) to the toast. */
function attachmentErrorMessage(err: unknown): string {
  if (
    err &&
    typeof err === "object" &&
    "response" in err &&
    (err as { response?: { data?: { errors?: unknown; message?: unknown } } }).response?.data
  ) {
    const data = (err as { response: { data: { errors?: unknown; message?: unknown } } }).response.data;
    if (Array.isArray(data.errors) && typeof data.errors[0] === "string") return data.errors[0];
    if (typeof data.message === "string") return data.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return "Upload failed.";
}
