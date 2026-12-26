using System.Data.SqlClient;
using System.Collections;
using System.Dynamic;
using System.Security.Claims;
using Dooura.API.Common.Extensions;
using Dooura.API.Common.Helpers;
using Dooura.API.Common.Security;
using Dooura.Application.Common.Models;
using Dooura.Application.Files.Interfaces;
using Dooura.Application.Notifications.Interfaces;
using Dooura.Application.TaskManagement.DTOs;
using Dooura.Application.TaskManagement.Interfaces;
using Dooura.Application.UserMaster.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/")]
    [Authorize]
    public class TaskManagementController : ControllerBase
    {
        private readonly ITaskService _taskService;
        private readonly INotificationPushService _notificationPushService;
        private readonly IUserService _userService;
        private readonly IFileService _fileService;
        private readonly ILogger<TaskManagementController> _logger;

        public TaskManagementController(
            ITaskService taskService,
            INotificationPushService notificationPushService,
            IUserService userService,
            IFileService fileService,
            ILogger<TaskManagementController> logger)
        {
            _taskService = taskService;
            _notificationPushService = notificationPushService;
            _userService = userService;
            _fileService = fileService;
            _logger = logger;
        }

        /// <summary>SP_TaskManagement flag 600 — create task.</summary>
        [HttpPost("postTask")]
        public async Task<IActionResult> CreateTask([FromBody] CreateTaskRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _taskService.CreateTaskAsync(request, clientId);
                var targetUsers = new HashSet<int>();
                if (request.SelectedAssigneeIds is { Count: > 0 })
                {
                    foreach (var selectedUserId in request.SelectedAssigneeIds)
                    {
                        if (selectedUserId > 0)
                        {
                            targetUsers.Add(selectedUserId);
                        }
                    }
                }
                await _notificationPushService.PushNotificationsToUsersAsync(clientId, targetUsers);
                return this.ApiCreated((object?)result, "Task created successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create task");
            }
        }

        /// <summary>SP_TaskManagement flag 601 — update task. Pass business <c>taskId</c> in header.</summary>
        [HttpPut("putTask")]
        public async Task<IActionResult> UpdateTask([FromHeader] int taskId, [FromBody] UpdateTaskRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _taskService.UpdateTaskAsync(taskId, request, clientId);
                var targetUsers = new HashSet<int>();
                //if (request.AssigneeId is > 0)
                //{
                //    targetUsers.Add(request.AssigneeId.GetValueOrDefault());
                //}

                if (request.SelectedAssigneeIds is { Count: > 0 })
                {
                    foreach (var selectedUserId in request.SelectedAssigneeIds)
                    {
                        if (selectedUserId > 0)
                        {
                            targetUsers.Add(selectedUserId);
                        }
                    }
                }

                await _notificationPushService.PushNotificationsToUsersAsync(clientId, targetUsers);

                var message = TryExtractMessage(result) ?? "Task updated successfully";
                if (message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                {
                    return ControllerBaseExtensions.ApiNotFound(this, message);
                }

                return ControllerBaseExtensions.ApiSuccess(this, (object?)result, message);
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update task");
            }
        }

        /// <summary>SP_TeamManagerDashboard flag 906 lists review tasks; flag 908 approves: <c>review</c> → <c>completed</c> (manager from JWT as <c>@ManagerUserID</c>).</summary>
        [HttpPost("postTaskReviewApprove")]
        public async Task<IActionResult> PostTaskReviewApprove([FromHeader] int taskId, [FromQuery] int projectId)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var userId = TryGetUserIdFromJwt();
                if (userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var result = await _taskService.ApproveTaskReviewAsync(taskId, projectId, clientId, userId.Value);
                var task = await _taskService.GetTaskByIdAsync(taskId, clientId);
                var targetUsers = task is IDictionary<string, object?> taskRow
                    ? AssignedUserIdExtractor.ExtractAssignedUserIds(taskRow)
                    : new HashSet<int>();
                if (targetUsers.Count > 0)
                {
                    await _notificationPushService.PushNotificationsToUsersAsync(clientId, targetUsers);
                }
                return ControllerBaseExtensions.ApiSuccess(this, (object?)result,
                    ((dynamic?)result)?.message?.ToString() ?? "Review approved");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (SqlException ex)
            {
                if (ex.Message.Contains("not in Review", StringComparison.OrdinalIgnoreCase)
                    || ex.Message.Contains("ProjectId does not match", StringComparison.OrdinalIgnoreCase))
                {
                    return this.ApiBadRequest("Cannot approve", new List<string> { ex.Message });
                }
                return this.ApiException(ex, "Failed to approve review");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to approve review");
            }
        }

        /// <summary>SP_TeamManagerDashboard flag 909 — reject review: <c>review</c> → <c>in-progress</c> with required <c>commentText</c>.</summary>
        [HttpPost("postTaskReviewReject")]
        public async Task<IActionResult> PostTaskReviewReject([FromHeader] int taskId, [FromQuery] int projectId, [FromBody] RejectTaskReviewRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var userId = TryGetUserIdFromJwt();
                if (userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var result = await _taskService.RejectTaskReviewAsync(taskId, projectId, clientId, userId.Value, request.CommentText);
                var task = await _taskService.GetTaskByIdAsync(taskId, clientId);
                var targetUsers = task is IDictionary<string, object?> taskRow
                    ? AssignedUserIdExtractor.ExtractAssignedUserIds(taskRow)
                    : new HashSet<int>();
                if (targetUsers.Count > 0)
                {
                    await _notificationPushService.PushNotificationsToUsersAsync(clientId, targetUsers);
                }
                return ControllerBaseExtensions.ApiSuccess(this, (object?)result,
                    ((dynamic?)result)?.message?.ToString() ?? "Review rejected");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
                            catch (SqlException ex)
            {
                if (ex.Message.Contains("not in Review", StringComparison.OrdinalIgnoreCase)
                    || ex.Message.Contains("ProjectId does not match", StringComparison.OrdinalIgnoreCase)
                    || ex.Message.Contains("commentText", StringComparison.OrdinalIgnoreCase))
                {
                    return this.ApiBadRequest("Cannot reject", new List<string> { ex.Message });
                }
                return this.ApiException(ex, "Failed to reject review");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to reject review");
            }
        }

        /// <summary>SP_TaskManagement flag 604 — update status (in-progress, etc.). Caller must be in <c>selectedAssigneeIds</c> for the task.</summary>
        [HttpPatch("patchTaskStatus")]
        public async Task<IActionResult> PatchTaskStatus([FromHeader] int taskId, [FromBody] UpdateTaskStatusByAssigneeRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var userId = TryGetUserIdFromJwt();
                if (userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var result = await _taskService.UpdateTaskStatusByAssigneeAsync(taskId, userId.Value, request, clientId);
                return ControllerBaseExtensions.ApiSuccess(this, (object?)result,
                    ((dynamic?)result)?.message?.ToString() ?? "Status updated successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (SqlException ex)
            {
                if (ex.Message.Contains("not assigned", StringComparison.OrdinalIgnoreCase)
                    || ex.Message.Contains("Only an assigned user", StringComparison.OrdinalIgnoreCase))
                {
                    return this.ApiBadRequest("Forbidden", new List<string> { ex.Message });
                }
                return this.ApiException(ex, "Failed to update task status");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update task status");
            }
        }

        /// <summary>SP_DeleteTask — permanently delete a task with its time log, comments and history.</summary>
        [HttpDelete("deleteTask")]
        [RequireCompanyAdmin]
        public async Task<IActionResult> DeleteTask([FromHeader] int taskId)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                if (taskId <= 0)
                {
                    return this.ApiBadRequest("Invalid task",
                        new List<string> { "taskId header is required and must be positive." });
                }

                var result = await _taskService.DeleteTaskAsync(taskId, clientId);
                var message = TryExtractMessage(result) ?? "Task deleted successfully";
                if (message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                {
                    return ControllerBaseExtensions.ApiNotFound(this, message);
                }

                await DeleteTaskFilesAsync(clientId, taskId);
                return ControllerBaseExtensions.ApiSuccess(this, (object?)result, message);
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to delete task");
            }
        }

        /// <summary>The number of a deleted task can be given to a new one, which must not show the old files.</summary>
        private async Task DeleteTaskFilesAsync(long clientId, int taskId)
        {
            try
            {
                foreach (var file in await _fileService.ListAsync(clientId, FileScope.TaskAttachment, taskId, CancellationToken.None))
                {
                    await _fileService.DeleteAsync(clientId, file.FileId, CancellationToken.None);
                }
            }
            catch (Exception ex)
            {
                // The task itself is gone; do not report the deletion as failed.
                _logger.LogWarning(ex, "Files of deleted task {TaskId} could not be removed", taskId);
            }
        }

        /// <summary>SP_TaskManagement flag 605 — task, history, comments, and timer entries by business <c>taskId</c>.</summary>
        [HttpGet("getTask/{taskId:int}")]
        public async Task<IActionResult> GetTaskById(int taskId)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _taskService.GetTaskByIdAsync(taskId, clientId);
                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString();
                    if (message != null && message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                }
                catch { /* dynamic */ }

                if (result == null)
                    return this.ApiNotFound("Task not found");

                return this.ApiSuccess((object?)result, "Task retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve task");
            }
        }

        /// <summary>SP_TaskManagement flag 602 — list tasks for a project.</summary>
        [HttpGet("getTasksByProject")]
        public async Task<IActionResult> GetTasksByProject([FromQuery] int projectId, [FromQuery] string? tag = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var tasks = await _taskService.GetTasksByProjectAsync(clientId, projectId, tag);
                var users = await _userService.GetAllUsersAsync(clientId);
                var userLookup = BuildUserNameLookup(users);

                var tasksWithAssignees = tasks.Select(task =>
                {
                    if (task is not IDictionary<string, object?> row)
                        return task;

                    var taskMap = new ExpandoObject() as IDictionary<string, object?>;
                    foreach (var entry in row)
                    {
                        taskMap[entry.Key] = entry.Value;
                    }

                    var assignedIds = AssignedUserIdExtractor.ExtractAssignedUserIds(row);
                    var assignedNames = assignedIds
                        .Where(userLookup.ContainsKey)
                        .Select(id => userLookup[id])
                        .Distinct(StringComparer.OrdinalIgnoreCase)
                        .ToList();

                    taskMap["assignedMemberNames"] = assignedNames;
                    return (dynamic)taskMap;
                }).ToList();

                return this.ApiSuccess(tasksWithAssignees, "Tasks retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve tasks");
            }
        }

        /// <summary>SP_TaskManagement flag 606 — list in-progress tasks for a project.</summary>
        [HttpGet("getInProgressTasksByProject")]
        public async Task<IActionResult> GetInProgressTasksByProject([FromQuery] int projectId)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var tasks = await _taskService.GetInProgressTasksByProjectAsync(clientId, projectId);
                return this.ApiSuccess(tasks, "In-progress tasks retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve in-progress tasks");
            }
        }

        /// <summary>SP_TaskComments flag 700 — add comment; author from JWT.</summary>
        [HttpPost("postTaskComment")]
        public async Task<IActionResult> PostTaskComment([FromBody] CreateTaskCommentRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var userId = TryGetUserIdFromJwt();
                if (userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var result = await _taskService.CreateTaskCommentAsync(request, clientId, userId.Value);
                var okMessage = "Comment created successfully";
                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString();
                    if (message != null && message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                    if (!string.IsNullOrEmpty(message))
                        okMessage = message;
                }
                catch { /* dynamic */ }

                return this.ApiCreated((object?)result, okMessage);
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create comment");
            }
        }

        /// <summary>SP_TaskTimerLog flag 720 — log timer start/pause/stop; actor from JWT.</summary>
        [HttpPost("postTaskTimerAction")]
        public async Task<IActionResult> PostTaskTimerAction([FromBody] PostTaskTimerActionRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var userId = TryGetUserIdFromJwt();
                if (userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var result = await _taskService.PostTaskTimerActionAsync(request, clientId, userId.Value);
                var okMessage = "Timer entry saved successfully";
                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString();
                    if (message != null && message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }

                    if (!string.IsNullOrEmpty(message))
                        okMessage = message;
                }
                catch
                {
                    // dynamic
                }

                return this.ApiCreated((object?)result, okMessage);
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to save timer entry");
            }
        }

        /// <summary>SP_TaskSubtask 730 — toggle a subtask's completed flag; actor from JWT.</summary>
        [HttpPost("patchSubtask")]
        public async Task<IActionResult> PatchSubtask([FromBody] SetSubtaskCompletedRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var userId = TryGetUserIdFromJwt();
                if (userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                if (string.IsNullOrWhiteSpace(request?.SubtaskId))
                {
                    return this.ApiBadRequest("Validation failed", new List<string> { "subtaskId is required." });
                }

                var result = await _taskService.SetSubtaskCompletedAsync(request, clientId, userId.Value);

                try
                {
                    var message = ((dynamic?)result)?.message?.ToString();
                    if (message != null && message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                }
                catch { /* dynamic */ }

                return this.ApiSuccess((object?)result, "Subtask updated successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update subtask");
            }
        }

        /// <summary>SP_TaskTimerLog flag 721 — timer log entries by <c>taskId</c> and <c>projectId</c>.</summary>
        [HttpGet("getTaskTimerLog")]
        public async Task<IActionResult> GetTaskTimerLog([FromQuery] int taskId, [FromQuery] int projectId)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _taskService.GetTaskTimerLogAsync(taskId, projectId, clientId);
                return this.ApiSuccess(rows, "Task timer log retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve task timer log");
            }
        }

        /// <summary>SP_TaskManagement flag 607 — project overview by <c>projectId</c>.</summary>
        [HttpGet("getProjectOverview")]
        public async Task<IActionResult> GetProjectOverview([FromQuery] int projectId)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _taskService.GetProjectOverviewAsync(projectId, clientId);
                if (!await RolePermissions.UserCanAsync(HttpContext, "projectmanagement", "edit"))
                    RolePermissions.RemoveFields(new[] { ((IDictionary<string, object?>)result!)["summary"]! }, "estimatedCost");
                return this.ApiSuccess((object?)result, "Project overview retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project overview");
            }
        }

        /// <summary>SP_TaskManagement flag 608 — list distinct tags for tasks in a project.</summary>
        [HttpGet("projects/{projectId:int}/tasks/tags")]
        public async Task<IActionResult> GetProjectTaskTags(int projectId)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var tags = await _taskService.GetProjectTaskTagsAsync(clientId, projectId);
                return this.ApiSuccess(tags, "Project task tags retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project task tags");
            }
        }

        /// <summary>SP_TaskManagement flag 609 — task performance chart data in one call (week, month, year).</summary>
        [HttpGet("getTaskPerformanceChart")]
        public async Task<IActionResult> GetTaskPerformanceChart([FromQuery] int? projectId = null, [FromQuery] int? year = null, [FromQuery] int? month = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                if (month.HasValue && (month.Value < 1 || month.Value > 12))
                {
                    return this.ApiBadRequest("Invalid month",
                        new List<string> { "month must be between 1 and 12." });
                }

                var result = await _taskService.GetTaskPerformanceChartAsync(clientId, projectId, year, month);
                return this.ApiSuccess((object?)result, "Task performance chart retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve task performance chart");
            }
        }

        /// <summary>SP_TaskComments flag 701 — list comments for a task (oldest first).</summary>
        [HttpGet("getTaskComments/{taskId:int}")]
        public async Task<IActionResult> GetTaskComments(int taskId, [FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _taskService.GetTaskCommentsAsync(taskId, clientId, projectId);
                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString();
                    if (message != null && message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                }
                catch { /* dynamic may be List */ }

                return this.ApiSuccess((object?)result, "Comments retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve comments");
            }
        }

        /// <summary>SP_TaskMeetings flag 710 — create meeting; organizer from JWT.</summary>
        [HttpPost("postTaskMeeting")]
        public async Task<IActionResult> PostTaskMeeting([FromBody] CreateTaskMeetingRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var userId = TryGetUserIdFromJwt();
                if (userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var hasTaskIds = request.TaskIds is { Count: > 0 } && request.TaskIds.Any(id => id > 0);
                if ((request.ProjectId is null or <= 0) && !hasTaskIds)
                {
                    return this.ApiBadRequest("Invalid meeting scope",
                        new List<string> { "Provide taskIds, or projectId." });
                }

                var result = await _taskService.CreateTaskMeetingAsync(request, clientId, userId.Value);
                var okMessage = "Meeting created successfully";
                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString();
                    if (message != null && message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                    if (!string.IsNullOrEmpty(message))
                        okMessage = message;
                }
                catch { /* dynamic */ }

                return this.ApiCreated((object?)result, okMessage);
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create meeting");
            }
        }

        /// <summary>SP_TaskMeetings flag 711 — update meeting. Header: <c>meetingId</c>, query <c>projectId</c>, body optional <c>taskIds[]</c>.</summary>
        [HttpPut("putTaskMeeting")]
        public async Task<IActionResult> PutTaskMeeting([FromHeader] long meetingId, [FromBody] UpdateTaskMeetingRequest request, [FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var userId = TryGetUserIdFromJwt();
                if (userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                if (meetingId <= 0)
                {
                    return this.ApiBadRequest("Invalid meeting",
                        new List<string> { "meetingId header must be a positive number." });
                }
                if (projectId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid project",
                        new List<string> { "projectId query parameter is required and must be positive." });
                }

                if (request.TaskIds is { Count: > 0 } && request.TaskIds.Any(id => id <= 0))
                {
                    return this.ApiBadRequest("Invalid taskIds",
                        new List<string> { "taskIds must contain only positive integers." });
                }

                var result = await _taskService.UpdateTaskMeetingAsync(meetingId, request, clientId, userId.Value, projectId.Value);

                var okMsg = "Meeting updated successfully";
                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString();
                    if (message != null && message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                    if (!string.IsNullOrEmpty(message))
                        okMsg = message;
                }
                catch { /* dynamic */ }

                return ControllerBaseExtensions.ApiSuccess(this, (object?)result, okMsg);
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update meeting");
            }
        }

        /// <summary>SP_TaskMeetings flag 712 — list meetings by project and optional taskIds (comma-separated). If taskIds is null/empty, returns all meetings for the project.</summary>
        [HttpGet("getTaskMeetings")]
        public async Task<IActionResult> GetTaskMeetingsByFilters(
            [FromQuery] int? projectId = null,
            [FromQuery] string? taskIds = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var parsedTaskIds = new List<int>();
                if (!string.IsNullOrWhiteSpace(taskIds))
                {
                    var parts = taskIds.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
                    foreach (var part in parts)
                    {
                        if (!int.TryParse(part, out var parsed) || parsed <= 0)
                        {
                            return this.ApiBadRequest("Invalid taskIds",
                                new List<string> { "taskIds must be comma-separated positive integers (example: 101,102,103)." });
                        }

                        parsedTaskIds.Add(parsed);
                    }
                }

                if (projectId is null)
                {
                    return this.ApiBadRequest("Invalid request",
                        new List<string> { "projectId is required." });
                }

                var result = await _taskService.GetTaskMeetingsAsync(
                    clientId,
                    projectId: projectId,
                    taskId: null,
                    taskIds: parsedTaskIds.Count > 0 ? parsedTaskIds : null);

                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString();
                    if (message != null && message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                }
                catch { /* dynamic may be List */ }

                return this.ApiSuccess((object?)result, "Meetings retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve meetings");
            }
        }

        /// <summary>SP_TaskMeetings flag 713 — permanently delete meeting by meetingId.</summary>
        [HttpDelete("deleteTaskMeeting")]
        public async Task<IActionResult> DeleteTaskMeeting([FromQuery] long? meetingId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var userId = TryGetUserIdFromJwt();
                if (userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                if (meetingId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid meeting",
                        new List<string> { "meetingId query parameter is required and must be positive." });
                }

                var result = await _taskService.DeleteTaskMeetingAsync(meetingId.Value, clientId, userId.Value);
                var message = TryExtractMessage(result) ?? "Meeting deleted successfully";
                if (message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                {
                    return ControllerBaseExtensions.ApiNotFound(this, message);
                }

                return ControllerBaseExtensions.ApiSuccess(this, (object?)result, message);
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to delete meeting");
            }
        }

        /// <summary>SP_TaskManagement flag 603 — tasks assigned to a user (default: JWT user). Optional <c>userId</c> override.</summary>
        [HttpGet("getAssignedTasks")]
        public async Task<IActionResult> GetAssignedTasks([FromQuery] int? userId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var effectiveUserId = userId ?? TryGetUserIdFromJwt();
                if (effectiveUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT. Pass userId query or use a token with UserId claim." });
                }

                var tasks = await _taskService.GetAssignedTasksAsync(clientId, effectiveUserId.Value);
                return this.ApiSuccess(tasks, "Assigned tasks retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve assigned tasks");
            }
        }

        private bool TryGetClientId(out long clientId)
        {
            clientId = 0;
            var claim = User.FindFirst("ClientId")?.Value;
            return !string.IsNullOrEmpty(claim) && long.TryParse(claim, out clientId);
        }

        private int? TryGetUserIdFromJwt()
        {
            var v = User.FindFirst("UserId")?.Value
                ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            return int.TryParse(v, out var id) ? id : null;
        }

        private static string? TryExtractMessage(object? payload)
        {
            if (payload is null)
                return null;

            if (payload is IDictionary<string, object?> dict)
            {
                if (dict.TryGetValue("message", out var lowerMsg) && lowerMsg is not null)
                    return lowerMsg.ToString();
                if (dict.TryGetValue("Message", out var upperMsg) && upperMsg is not null)
                    return upperMsg.ToString();
            }

            var type = payload.GetType();
            var messageProp = type.GetProperty("message") ?? type.GetProperty("Message");
            var value = messageProp?.GetValue(payload);
            return value?.ToString();
        }

        private static Dictionary<int, string> BuildUserNameLookup(IEnumerable<dynamic> users)
        {
            var lookup = new Dictionary<int, string>();

            foreach (var user in users)
            {
                if (user is not IDictionary<string, object?> userRow)
                    continue;

                var userId = TryGetIntFromKeys(userRow, "userId", "UserId", "UserID", "id", "Id", "ID");
                var userName = TryGetStringFromKeys(userRow, "userName", "UserName", "name", "Name");

                if (userId.HasValue && userId.Value > 0 && !string.IsNullOrWhiteSpace(userName))
                {
                    lookup[userId.Value] = userName;
                }
            }

            return lookup;
        }

        private static int? TryGetIntFromKeys(IDictionary<string, object?> row, params string[] keys)
        {
            foreach (var key in keys)
            {
                if (!row.TryGetValue(key, out var value) || value is null)
                    continue;

                if (int.TryParse(value.ToString(), out var parsed))
                    return parsed;
            }

            return null;
        }

        private static string? TryGetStringFromKeys(IDictionary<string, object?> row, params string[] keys)
        {
            foreach (var key in keys)
            {
                if (!row.TryGetValue(key, out var value) || value is null)
                    continue;

                var text = value.ToString();
                if (!string.IsNullOrWhiteSpace(text))
                    return text;
            }

            return null;
        }
    }
}
