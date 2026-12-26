using Dooura.Application.TaskManagement.DTOs;

namespace Dooura.Application.TaskManagement.Interfaces
{
    public interface ITaskService
    {
        /// <summary>SP_TaskManagement flag 600.</summary>
        Task<dynamic?> CreateTaskAsync(CreateTaskRequest request, long clientId);

        /// <summary>SP_TaskManagement flag 601.</summary>
        Task<dynamic?> UpdateTaskAsync(int taskId, UpdateTaskRequest request, long clientId);

        /// <summary>SP_TaskManagement flag 602 (optional tag filter).</summary>
        Task<List<dynamic>> GetTasksByProjectAsync(long clientId, int projectId, string? tag = null);

        /// <summary>SP_TaskManagement flag 603.</summary>
        Task<List<dynamic>> GetAssignedTasksAsync(long clientId, int userId);

        /// <summary>SP_TaskManagement flag 604 — status update by assignee.</summary>
        Task<dynamic?> UpdateTaskStatusByAssigneeAsync(int taskId, int employeeUserId, UpdateTaskStatusByAssigneeRequest request, long clientId);
        Task<dynamic?> DeleteTaskAsync(int taskId, long clientId);

        /// <summary>SP_TaskManagement flag 605 — single task by business task id (includes timerEntries when RS4 present).</summary>
        Task<dynamic?> GetTaskByIdAsync(int taskId, long clientId);

        /// <summary>SP_TaskManagement flag 606 — in-progress tasks by project.</summary>
        Task<List<dynamic>> GetInProgressTasksByProjectAsync(long clientId, int projectId);

        /// <summary>SP_TaskComments flag 700.</summary>
        Task<dynamic?> CreateTaskCommentAsync(CreateTaskCommentRequest request, long clientId, int authorUserId);

        /// <summary>SP_TaskComments flag 701 — ordered list or single not-found row from SP.</summary>
        Task<dynamic?> GetTaskCommentsAsync(int taskId, long clientId, int? projectId = null);

        /// <summary>SP_TaskMeetings flag 710.</summary>
        Task<dynamic?> CreateTaskMeetingAsync(CreateTaskMeetingRequest request, long clientId, int organizerUserId);

        /// <summary>SP_TaskMeetings flag 711.</summary>
        Task<dynamic?> UpdateTaskMeetingAsync(long meetingId, UpdateTaskMeetingRequest request, long clientId, int actorUserId, int projectId);

        /// <summary>SP_TaskMeetings flag 712 — list meetings by project and/or one-or-many task ids.</summary>
        Task<dynamic?> GetTaskMeetingsAsync(long clientId, int? projectId = null, int? taskId = null, List<int>? taskIds = null);

        /// <summary>SP_TaskMeetings flag 713 — permanent delete meeting by meetingId.</summary>
        Task<dynamic?> DeleteTaskMeetingAsync(long meetingId, long clientId, int actorUserId);

        /// <summary>SP_TaskTimerLog flag 720.</summary>
        Task<dynamic?> PostTaskTimerActionAsync(PostTaskTimerActionRequest request, long clientId, int actorUserId);

        /// <summary>SP_TaskSubtask 730 — set a subtask's completed flag in the task's DetailsJson.</summary>
        Task<dynamic?> SetSubtaskCompletedAsync(SetSubtaskCompletedRequest request, long clientId, int actorUserId);

        /// <summary>SP_TaskTimerLog flag 721 — timer log list by task and project.</summary>
        Task<List<dynamic>> GetTaskTimerLogAsync(int taskId, int projectId, long clientId);

        /// <summary>SP_TaskManagement flag 607 — project overview.</summary>
        Task<dynamic?> GetProjectOverviewAsync(int projectId, long clientId);

        /// <summary>SP_TaskManagement flag 608 — distinct tags for project tasks.</summary>
        Task<List<dynamic>> GetProjectTaskTagsAsync(long clientId, int projectId);

        /// <summary>SP_TaskManagement flag 609 — task performance chart result sets for week, month, and year.</summary>
        Task<dynamic?> GetTaskPerformanceChartAsync(long clientId, int? projectId = null, int? year = null, int? month = null);

        /// <summary>SP_TeamManagerDashboard flag 908 — approve review: <c>review</c> → <c>completed</c> (manager = <c>@ManagerUserID</c>).</summary>
        Task<dynamic?> ApproveTaskReviewAsync(int taskId, int projectId, long clientId, int managerUserId);

        /// <summary>SP_TeamManagerDashboard flag 909 — reject review: <c>review</c> → <c>in-progress</c> with note (manager).</summary>
        Task<dynamic?> RejectTaskReviewAsync(int taskId, int projectId, long clientId, int managerUserId, string commentText);
    }
}
