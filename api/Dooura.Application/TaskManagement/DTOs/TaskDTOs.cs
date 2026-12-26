using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Dooura.Application.TaskManagement.DTOs
{
    public class TaskSubtaskItem
    {
        public string? Id { get; set; }
        public string? Title { get; set; }
        public bool Completed { get; set; }
    }

    public class TaskCustomFieldItem
    {
        public string? Id { get; set; }
        public string? Name { get; set; }
        public string? Type { get; set; }
        public bool Required { get; set; }
        public List<string>? Options { get; set; }
        public string? Placeholder { get; set; }
        public decimal? Min { get; set; }
        public decimal? Max { get; set; }
        public decimal? Step { get; set; }
        public string? Value { get; set; }
    }

    /// <summary>Body for SP_TaskManagement flag 600. Maps to JSON keys expected by the stored procedure.</summary>
    public class CreateTaskRequest
    {
        [Required]
        [MaxLength(500)]
        public string Title { get; set; } = string.Empty;

        public string? Description { get; set; }
        public string? Notes { get; set; }

        /// <summary>Stored in AssigneeID column — task creator (per API contract).</summary>
        [Required]
        public int AssigneeId { get; set; }

        public string? Status { get; set; }
        public string? Priority { get; set; }

        public DateTime? StartDate { get; set; }
        public DateTime? DueDate { get; set; }

        [Range(0, 999999)]
        public decimal? EstimatedHours { get; set; }

        [Required]
        public int ProjectId { get; set; }

        public int? ModuleId { get; set; }

        public List<int>? SelectedAssigneeIds { get; set; }
        public List<TaskSubtaskItem>? Subtasks { get; set; }
        public List<TaskCustomFieldItem>? CustomFields { get; set; }
        public List<string>? UploadedFiles { get; set; }
        public List<string>? Tags { get; set; }

        /// <summary>Optional full details object; if present, SP uses it instead of building from subtasks/tags/etc.</summary>
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public System.Text.Json.JsonElement? Details { get; set; }
    }

    /// <summary>Body for SP_TaskManagement flag 601. Omitted properties are not sent to the SP merge path.</summary>
    public class UpdateTaskRequest
    {
        [MaxLength(500)]
        public string? Title { get; set; }

        public string? Description { get; set; }
        public string? Notes { get; set; }
        public int? AssigneeId { get; set; }
        public string? Status { get; set; }
        public string? Priority { get; set; }
        public DateTime? StartDate { get; set; }
        public DateTime? DueDate { get; set; }

        [Range(0, 999999)]
        public decimal? EstimatedHours { get; set; }

        public int? ProjectId { get; set; }
        public int? ModuleId { get; set; }

        public List<int>? SelectedAssigneeIds { get; set; }
        public List<TaskSubtaskItem>? Subtasks { get; set; }
        public List<TaskCustomFieldItem>? CustomFields { get; set; }
        public List<string>? UploadedFiles { get; set; }
        public List<string>? Tags { get; set; }

        /// <summary>User id for task history / audit (who performed the update). Falls back to task creator in SP.</summary>
        public int? ActorUserId { get; set; }

        /// <summary>Inserts a Comment Added history row when set.</summary>
        public string? CommentText { get; set; }

        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public System.Text.Json.JsonElement? Details { get; set; }
    }

    /// <summary>SP_TaskManagement flag 604 — only assigned users may change status.</summary>
    public class UpdateTaskStatusByAssigneeRequest
    {
        [Required]
        [MaxLength(64)]
        public string Status { get; set; } = string.Empty;

        /// <summary>Optional; defaults to JWT user passed as SP @UserID.</summary>
        public int? ActorUserId { get; set; }
    }

    /// <summary>SP_TeamManagerDashboard flag 909 — manager rejects a task in <c>review</c>; <see cref="CommentText"/> is required by the SP.</summary>
    public class RejectTaskReviewRequest
    {
        [Required]
        [MaxLength(4000)]
        public string CommentText { get; set; } = string.Empty;
    }

    /// <summary>SP_TaskComments flag 700 — <c>mentions[]</c> item.</summary>
    public class TaskCommentMentionItem
    {
        public int UserId { get; set; }
        public string? Name { get; set; }
    }

    /// <summary>SP_TaskComments flag 700 — <c>attachments[]</c> item.</summary>
    public class TaskCommentAttachmentItem
    {
        public string? FileName { get; set; }
        public string? FileType { get; set; }
        public string? FileUrl { get; set; }
        public long? FileSizeBytes { get; set; }
    }

    /// <summary>Body for POST /patchSubtask — toggle a subtask's completed flag (SP_TaskSubtask 730).</summary>
    public class SetSubtaskCompletedRequest
    {
        [Required]
        public int TaskId { get; set; }

        [Required]
        public int ProjectId { get; set; }

        /// <summary>Stable GUID id of the subtask inside the task's DetailsJson.subtasks[].</summary>
        [Required]
        public string SubtaskId { get; set; } = string.Empty;

        public bool Completed { get; set; }
    }

    /// <summary>Body for SP_TaskTimerLog flag 720. Actor comes from JWT.</summary>
    public class PostTaskTimerActionRequest
    {
        [Required]
        public int TaskId { get; set; }

        [Required]
        public int ProjectId { get; set; }

        /// <summary>Timer action: <c>start</c>, <c>pause</c>, or <c>stop</c> (case-insensitive).</summary>
        [Required]
        [RegularExpression(@"^(?i)(start|pause|stop)$")]
        public string Action { get; set; } = string.Empty;

        public string? Note { get; set; }

        [Required]
        public DateTime OccurredAt { get; set; }

        public DateTime? StartTime { get; set; }
        public DateTime? EndTime { get; set; }

        /// <summary>Optional stable GUID id of a subtask — scopes this timer entry to that subtask.</summary>
        public string? SubtaskId { get; set; }
    }

    /// <summary>Body for SP_TaskComments flag 700. Author comes from JWT.</summary>
    public class CreateTaskCommentRequest
    {
        [Required]
        public int TaskId { get; set; }

        /// <summary>Optional; resolved from task row when omitted.</summary>
        public int? ProjectId { get; set; }

        public string? ContentHtml { get; set; }
        public string? ContentText { get; set; }
        public List<TaskCommentMentionItem>? Mentions { get; set; }
        public List<TaskCommentAttachmentItem>? Attachments { get; set; }
    }

    /// <summary>Body for SP_TaskMeetings flag 710. Organizer from JWT.</summary>
    public class CreateTaskMeetingRequest
    {
        public List<int>? TaskIds { get; set; }

        /// <summary>Project id for project-level meetings or when taskId is omitted.</summary>
        public int? ProjectId { get; set; }

        [Required]
        [MaxLength(500)]
        public string Title { get; set; } = string.Empty;

        [Required]
        public DateTime MeetingDate { get; set; }

        /// <summary>Local wall time e.g. <c>14:30</c>.</summary>
        public string? MeetingTime { get; set; }

        [MaxLength(2000)]
        public string? MeetingUrl { get; set; }

        public string? Notes { get; set; }
    }

    /// <summary>Body for SP_TaskMeetings flag 711 — include only fields to change.</summary>
    public class UpdateTaskMeetingRequest
    {
        [MaxLength(500)]
        public string? Title { get; set; }

        public List<int>? TaskIds { get; set; }
        public DateTime? MeetingDate { get; set; }
        public string? MeetingTime { get; set; }

        [MaxLength(2000)]
        public string? MeetingUrl { get; set; }

        public string? Notes { get; set; }
    }
}
