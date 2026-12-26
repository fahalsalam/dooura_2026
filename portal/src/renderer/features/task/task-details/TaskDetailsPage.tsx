import { useState, type FC } from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TabsContent } from "@/components/ui/tabs";
import { Page, PageHeader } from "@/components/page/Page";
import { PageTabs } from "@/components/page/PageTabs";
import { ScheduleMeetingDialog } from "@/components/task-details/ScheduleMeetingDialog";
import { TaskDetailsSidebar } from "@/components/task-details/TaskDetailsSidebar";
import { TimerNoteDialog } from "@/components/task-details/TimerNoteDialog";
import { TimerReasonDialog } from "@/components/task-details/TimerReasonDialog";
import { TaskCommentsTab } from "@/components/task-details/tabs/TaskCommentsTab";
import { TaskHistoryTab } from "@/components/task-details/tabs/TaskHistoryTab";
import { TaskMeetingTab } from "@/components/task-details/tabs/TaskMeetingTab";
import { TaskOverviewTab } from "@/components/task-details/tabs/TaskOverviewTab";
import { TaskSubtasksTab } from "@/components/task-details/tabs/TaskSubtasksTab";
import { TaskTimeLogsTab } from "@/components/task-details/tabs/TaskTimeLogsTab";
import type { TaskDetailsPageProps } from "@/components/task-details/taskDetailsTypes";
import { useTaskDetailsPage } from "@/components/task-details/useTaskDetailsPage";
import { useProjectDetailsQuery } from "@/renderer/features/project-management/api/hooks";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";
import type { AdminTask, AdminTaskStatus } from "@/types/adminTask";

const TAB_CONTENT = "mt-4";

function assigneeNames(task: AdminTask): string[] {
  const fromList = (Array.isArray(task.assignee) ? task.assignee : []).map((person) => person.name?.trim() ?? "").filter(Boolean);
  if (fromList.length > 0) return Array.from(new Set(fromList));
  return task.assigneeName?.trim() ? [task.assigneeName.trim()] : [];
}

export const TaskDetailsPage: FC<TaskDetailsPageProps> = (props) => {
  const { task, initialHistory = [], onBack, onChangeTaskStatus } = props;
  const s = useTaskDetailsPage(props);
  const isAdmin = useAppSelector(selectIsAdmin);
  const [reviewing, setReviewing] = useState(false);

  const taskId = task.patchTaskId ?? task.id;
  // The status procedure only updates tasks that belong to a project.
  const projectId = String(props.projectId ?? (task as AdminTask & { projectId?: string | number | null }).projectId ?? "");
  const hasProject = Number(projectId) > 0;
  const project = useProjectDetailsQuery(hasProject ? projectId : undefined);
  const changeStatus = hasProject ? onChangeTaskStatus : undefined;

  const review = async (status: AdminTaskStatus) => {
    setReviewing(true);
    try {
      await changeStatus?.(status);
    } finally {
      setReviewing(false);
    }
  };

  return (
    <Page>
      <div>
        {onBack && (
          <Button variant="link" className="h-auto p-0 text-sm font-normal text-muted-foreground" onClick={onBack}>
            Back
          </Button>
        )}
        <PageHeader
          title={task.title}
          description={`Task #${taskId}`}
          actions={
            <>
              {changeStatus && task.status === "on-review" && (
                <>
                  <Button variant="outline" disabled={reviewing} onClick={() => void review("re-work")}>Send back</Button>
                  <Button variant="outline" disabled={reviewing} onClick={() => void review("completed")}>Approve</Button>
                </>
              )}
              {s.timerRunning && <Button variant="outline" onClick={() => s.openTimerNoteDialog("pause")}>Pause timer</Button>}
              {(s.timerRunning || s.timerPaused) && (
                <Button variant="outline" onClick={() => s.openTimerNoteDialog("stop")}>Stop timer</Button>
              )}
              {!s.timerRunning && (
                <Button variant="outline" onClick={() => s.openTimerNoteDialog("start")}>{s.timerPaused ? "Resume timer" : "Start timer"}</Button>
              )}
              <Button onClick={s.handleEdit}>Edit</Button>
              {/* Deleting also erases time logs: company admins only, as in the API. */}
              {isAdmin && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" aria-label="More actions"><MoreHorizontal /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={s.handleDelete}>Delete task</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </>
          }
        />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <PageTabs
            value={s.activeTab}
            onChange={s.setActiveTab}
            tabs={[
              { key: "overview", label: "Overview" },
              { key: "subtasks", label: "Subtasks", count: s.subtasks.length },
              { key: "comments", label: "Comments", count: s.comments.length || undefined },
              { key: "timelogs", label: "Time log" },
              { key: "meeting", label: "Meetings" },
              { key: "history", label: "History" },
            ]}
          >
            <TabsContent value="overview" className={TAB_CONTENT}>
              <TaskOverviewTab taskId={Number(taskId)} description={task.description} notes={task.notes} />
            </TabsContent>
            <TabsContent value="subtasks" className={TAB_CONTENT}>
              <TaskSubtasksTab
                subtasks={s.subtasks}
                onToggle={s.handleToggleSubtask}
                busyId={s.subtaskBusyId}
                timers={s.subtaskTimers}
                nowMs={s.subtaskNowMs}
                timerBusyId={s.subtaskTimerBusyId}
                onStartTimer={s.handleStartSubtaskTimer}
                onStopTimer={s.handleStopSubtaskTimer}
              />
            </TabsContent>
            <TabsContent value="comments" className={TAB_CONTENT}>
              <TaskCommentsTab
                comments={s.comments}
                commentsLoading={s.commentsLoading}
                newComment={s.newComment}
                onNewCommentChange={s.setNewComment}
                pendingCommentAttachments={s.pendingCommentAttachments}
                onAttachFiles={s.handleAttachCommentFiles}
                onRemoveAttachment={s.removePendingAttachment}
                onAddComment={s.handleAddComment}
              />
            </TabsContent>
            <TabsContent value="timelogs" className={TAB_CONTENT}>
              <TaskTimeLogsTab logs={s.timeLogs} loading={s.timeLogsLoading} />
            </TabsContent>
            <TabsContent value="meeting" className={TAB_CONTENT}>
              <TaskMeetingTab meetings={s.meetings} meetingsLoading={s.meetingsLoading} onOpenSchedule={() => s.setIsMeetingDialogOpen(true)} />
            </TabsContent>
            <TabsContent value="history" className={TAB_CONTENT}>
              <TaskHistoryTab initialHistory={initialHistory} />
            </TabsContent>
          </PageTabs>
        </div>

        <aside aria-label="Task details">
          <TaskDetailsSidebar
            task={task}
            assigneeNames={assigneeNames(task)}
            projectName={hasProject ? project.data?.name ?? `Project ${projectId}` : null}
            createdByName={s.createdByName}
            updatedAt={s.updatedAtSafe}
            trackedSeconds={s.totalTimeMinutes * 60}
            sessions={s.timeAnalyticsLive.ready ? s.timeAnalyticsLive.sessions : null}
            timerRunning={s.timerRunning}
            timerPaused={s.timerPaused}
            onChangeTaskStatus={changeStatus}
          />
        </aside>
      </div>

      <ScheduleMeetingDialog
        open={s.isMeetingDialogOpen}
        onOpenChange={(open) => {
          s.setIsMeetingDialogOpen(open);
          if (!open) s.resetMeetingForm();
        }}
        meetingTitle={s.meetingTitle}
        onMeetingTitleChange={s.setMeetingTitle}
        meetingDate={s.meetingDate}
        onMeetingDateChange={s.setMeetingDate}
        meetingTime={s.meetingTime}
        onMeetingTimeChange={s.setMeetingTime}
        participantOptions={s.projectParticipants}
        participantsLoading={s.projectParticipantsLoading}
        selectedParticipantIds={s.selectedMeetingParticipantIds}
        onSelectedParticipantIdsChange={s.setSelectedMeetingParticipantIds}
        meetingUrl={s.meetingUrl}
        onMeetingUrlChange={s.setMeetingUrl}
        meetingNotes={s.meetingNotes}
        onMeetingNotesChange={s.setMeetingNotes}
        hasValidMeetingUrl={s.hasValidMeetingUrl}
        onCancel={() => {
          s.setIsMeetingDialogOpen(false);
          s.resetMeetingForm();
        }}
        onSave={s.handleSaveMeeting}
      />

      <TimerNoteDialog
        open={s.timerNoteDialogOpen}
        onOpenChange={s.setTimerNoteDialogOpen}
        actionType={s.timerActionType}
        note={s.timerActionNote}
        onNoteChange={s.setTimerActionNote}
        onCancel={() => {
          s.setTimerNoteDialogOpen(false);
          s.setTimerActionNote('');
        }}
        onConfirm={s.handleConfirmTimerAction}
      />

      <TimerReasonDialog
        open={s.timerReasonDialogOpen}
        onOpenChange={s.setTimerReasonDialogOpen}
        actionType={s.timerReasonAction}
        onConfirm={s.handleTimerReasonConfirm}
        onCancel={() => s.setTimerReasonDialogOpen(false)}
      />
    </Page>
  );
};

export default TaskDetailsPage;
