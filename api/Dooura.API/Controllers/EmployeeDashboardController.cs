using System.Data.SqlClient;
using System.Security.Claims;
using Dooura.API.Common.Extensions;
using Dooura.API.Common.Security;
using Dooura.Application.EmployeeDashboard.DTOs;
using Dooura.Application.EmployeeDashboard.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/")]
    [Authorize]
    public class EmployeeDashboardController : ControllerBase
    {
        private readonly IEmployeeDashboardService _employeeDashboardService;

        public EmployeeDashboardController(IEmployeeDashboardService employeeDashboardService)
        {
            _employeeDashboardService = employeeDashboardService;
        }

        #region Employee Dashboard (SP_EmployeeDashboard: 800-807)

        /// <summary>SP_EmployeeDashboard flag 800 — dashboard cards (hours, active tasks, completion rate).</summary>
        [HttpGet("getEmployeeDashboardCards")]
        public async Task<IActionResult> GetDashboardCards()
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var effectiveUserId = TryGetUserIdFromJwt();
                if (effectiveUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var result = await _employeeDashboardService.GetDashboardCardsAsync(clientId, effectiveUserId.Value);
                return this.ApiSuccess((object?)result, "Dashboard cards retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve dashboard cards");
            }
        }

        /// <summary>SP_EmployeeDashboard flag 801 — my tasks for a user. Optional <c>status</c> filter.</summary>
        [HttpGet("getEmployeeMyTasks")]
        public async Task<IActionResult> GetMyTasks([FromQuery] string? status = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var effectiveUserId = TryGetUserIdFromJwt();
                if (effectiveUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var rows = await _employeeDashboardService.GetMyTasksAsync(clientId, effectiveUserId.Value, status);
                return this.ApiSuccess(rows, "My tasks retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve my tasks");
            }
        }

        /// <summary>SP_EmployeeDashboard flag 806 — assigned tasks where status is <c>review</c>.</summary>
        [HttpGet("getEmployeeTasksOnReview")]
        public async Task<IActionResult> GetTasksOnReview()
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var effectiveUserId = TryGetUserIdFromJwt();
                if (effectiveUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var rows = await _employeeDashboardService.GetTasksOnReviewAsync(clientId, effectiveUserId.Value);
                return this.ApiSuccess(rows, "Tasks on review retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve tasks on review");
            }
        }

        /// <summary>SP_EmployeeDashboard flag 807 — assigned tasks where status is <c>rework</c>.</summary>
        [HttpGet("getEmployeeTasksOnRework")]
        public async Task<IActionResult> GetTasksOnRework()
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var effectiveUserId = TryGetUserIdFromJwt();
                if (effectiveUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var rows = await _employeeDashboardService.GetTasksOnReworkAsync(clientId, effectiveUserId.Value);
                return this.ApiSuccess(rows, "Tasks on rework retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve tasks on rework");
            }
        }

        /// <summary>SP_EmployeePerformance — performance metrics for the signed-in user (utilization, completed, avg cycle time, weekly focus hours).</summary>
        [HttpGet("getEmployeePerformance")]
        public async Task<IActionResult> GetEmployeePerformance()
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var effectiveUserId = TryGetUserIdFromJwt();
                if (effectiveUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var result = await _employeeDashboardService.GetEmployeePerformanceAsync(clientId, effectiveUserId.Value);
                return this.ApiSuccess((object?)result, "Employee performance retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve employee performance");
            }
        }

        /// <summary>SP_EmployeeDashboard flag 802 — projects derived from tasks assigned to the user.</summary>
        [HttpGet("getEmployeeAssignedProjects")]
        public async Task<IActionResult> GetAssignedProjects()
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var effectiveUserId = TryGetUserIdFromJwt();
                if (effectiveUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var rows = await _employeeDashboardService.GetAssignedProjectsAsync(clientId, effectiveUserId.Value);
                return this.ApiSuccess(rows, "Assigned projects retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve assigned projects");
            }
        }

        /// <summary>SP_EmployeeDashboard flag 803 — activity stream for the user.</summary>
        [HttpGet("getEmployeeActivityStream")]
        public async Task<IActionResult> GetActivityStream()
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var effectiveUserId = TryGetUserIdFromJwt();
                if (effectiveUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var rows = await _employeeDashboardService.GetActivityStreamAsync(clientId, effectiveUserId.Value);
                return this.ApiSuccess(rows, "Activity stream retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve activity stream");
            }
        }

        /// <summary>SP_EmployeeDashboard flag 804 — task detail row for a business <c>taskId</c>.</summary>
        [HttpGet("getEmployeeTaskDetail")]
        public async Task<IActionResult> GetTaskDetail([FromHeader] int taskId, [FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.GetTaskDetailAsync(clientId, taskId, projectId);
                if (result == null)
                {
                    return ControllerBaseExtensions.ApiNotFound(this, "Task not found");
                }

                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString();
                    if (!string.IsNullOrWhiteSpace(message)
                        && message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                }
                catch
                {
                    // ignore dynamic evaluation issues
                }

                return this.ApiSuccess((object?)result, "Task detail retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (SqlException ex)
            {
                return this.ApiException(ex, "Failed to retrieve task detail");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve task detail");
            }
        }

        /// <summary>SP_EmployeeDashboard flag 805 — notifications for the user.</summary>
        [HttpGet("getEmployeeNotifications")]
        public async Task<IActionResult> GetNotifications()
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var effectiveUserId = TryGetUserIdFromJwt();
                if (effectiveUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var rows = await _employeeDashboardService.GetNotificationsAsync(clientId, effectiveUserId.Value);
                return this.ApiSuccess(rows, "Notifications retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (SqlException ex)
            {
                return this.ApiException(ex, "Failed to retrieve notifications");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve notifications");
            }
        }

        #endregion

        #region Team Manager Dashboard (SP_TeamManagerDashboard: 900-907)

        /// <summary>SP_TeamManagerDashboard flag 900 — Team Members, Active Tasks, Delayed, Team Hours, Avg Utilization.</summary>
        [HttpGet("getTeamManagerDashboardCards")]
        public async Task<IActionResult> GetTeamManagerDashboardCards([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var managerUserId = TryGetUserIdFromJwt();
                if (managerUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var result = await _employeeDashboardService.GetTeamManagerCardsAsync(clientId, managerUserId.Value, projectId);
                return this.ApiSuccess((object?)result, "Team manager dashboard cards retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve team manager dashboard cards");
            }
        }

        /// <summary>SP_TeamManagerDashboard flag 901 — Team Tasks board view.</summary>
        [HttpGet("getTeamTasksBoard")]
        public async Task<IActionResult> GetTeamTasksBoard([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var managerUserId = TryGetUserIdFromJwt();
                if (managerUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var rows = await _employeeDashboardService.GetTeamTasksBoardAsync(clientId, managerUserId.Value, projectId);
                return this.ApiSuccess(rows, "Team tasks board retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve team tasks board");
            }
        }

        /// <summary>SP_TeamManagerDashboard flag 902 — Team Tasks list view.</summary>
        [HttpGet("getTeamTasksList")]
        public async Task<IActionResult> GetTeamTasksList([FromQuery] int? projectId = null, [FromQuery] int? roleId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var managerUserId = TryGetUserIdFromJwt();
                if (managerUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                // roleId=1 (admin/system role) should see all tasks without manager-only filtering.
                var effectiveManagerUserId = roleId == 1 ? 0 : managerUserId.Value;
                var rows = await _employeeDashboardService.GetTeamTasksListAsync(clientId, effectiveManagerUserId, projectId);
                return this.ApiSuccess(rows, "Team tasks list retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve team tasks list");
            }
        }

        /// <summary>SP_TeamManagerDashboard flag 903 — Team Tasks gantt view.</summary>
        [HttpGet("getTeamTasksGantt")]
        public async Task<IActionResult> GetTeamTasksGantt([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var managerUserId = TryGetUserIdFromJwt();
                if (managerUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var rows = await _employeeDashboardService.GetTeamTasksGanttAsync(clientId, managerUserId.Value, projectId);
                return this.ApiSuccess(rows, "Team tasks gantt retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve team tasks gantt");
            }
        }

        /// <summary>SP_TeamManagerDashboard flag 904 — per-user, per-day task count (weekly heatmap grid).</summary>
        [HttpGet("getWeeklyWorkloadHeatmap")]
        public async Task<IActionResult> GetWeeklyWorkloadHeatmap([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var managerUserId = TryGetUserIdFromJwt();
                if (managerUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var rows = await _employeeDashboardService.GetWeeklyWorkloadHeatmapAsync(clientId, managerUserId.Value, projectId);
                return this.ApiSuccess(rows, "Weekly workload heatmap retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve weekly workload heatmap");
            }
        }

        /// <summary>SP_TeamManagerDashboard flag 905 — alerts for manager and team.</summary>
        [HttpGet("getTeamAlerts")]
        public async Task<IActionResult> GetTeamAlerts([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var managerUserId = TryGetUserIdFromJwt();
                if (managerUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var rows = await _employeeDashboardService.GetTeamAlertsAsync(clientId, managerUserId.Value, projectId);
                return this.ApiSuccess(rows, "Team alerts retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve team alerts");
            }
        }

        /// <summary>SP_TeamManagerDashboard flag 906 — tasks pending manager action where board status is <c>Review</c>.</summary>
        [HttpGet("getPendingApprovals")]
        public async Task<IActionResult> GetPendingApprovals([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var managerUserId = TryGetUserIdFromJwt();
                if (managerUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var rows = await _employeeDashboardService.GetTeamPendingApprovalsAsync(clientId, managerUserId.Value, projectId);
                return this.ApiSuccess(rows, "Pending approvals retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve pending approvals");
            }
        }

        /// <summary>SP_TeamManagerDashboard flag 907 — team progress summary (in-progress, paused, review, completed, total).</summary>
        [HttpGet("getTeamProgress")]
        public async Task<IActionResult> GetTeamProgress([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var managerUserId = TryGetUserIdFromJwt();
                if (managerUserId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "UserId not found in JWT." });
                }

                var result = await _employeeDashboardService.GetTeamProgressAsync(clientId, managerUserId.Value, projectId);
                return this.ApiSuccess((object?)result, "Team progress retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve team progress");
            }
        }

        #endregion

        #region Project Manager Dashboard (SP_ProjectManagerDashboard: 1000-1005)

        /// <summary>SP_ProjectManagerDashboard flag 1000 — Total Projects, Total Budget, Total Spent, Delayed / At-Risk.</summary>
        [HttpGet("getProjectManagerDashboardCards")]
        [RequirePermission("dash-project", "view", OrModule = "dash-management")]
        public async Task<IActionResult> GetProjectManagerDashboardCards([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.GetProjectManagerCardsAsync(clientId, projectId);
                return this.ApiSuccess((object?)result, "Project manager dashboard cards retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project manager dashboard cards");
            }
        }

        /// <summary>SP_ProjectManagerDashboard flag 1001 — Project portfolio list.</summary>
        [HttpGet("getProjectPortfolio")]
        [RequirePermission("dash-project", "view")]
        public async Task<IActionResult> GetProjectPortfolio([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetProjectPortfolioAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Project portfolio retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project portfolio");
            }
        }

        /// <summary>SP_ProjectManagerDashboard flag 1002 — Single-project header: budget, spent, labour, progress, risk, due.</summary>
        [HttpGet("getProjectManagerDetailSummary")]
        [RequirePermission("dash-project", "view")]
        public async Task<IActionResult> GetProjectManagerDetailSummary([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                {
                    return this.ApiBadRequest("Invalid project",
                        new List<string> { "projectId must be a positive integer." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.GetProjectManagerDetailSummaryAsync(clientId, projectId);
                return this.ApiSuccess((object?)result, "Project detail summary retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project detail summary");
            }
        }

        /// <summary>SP_ProjectManagerDashboard flag 1003 — Task list for one project (latest row per task).</summary>
        [HttpGet("getProjectManagerDetailTasks")]
        [RequirePermission("dash-project", "view")]
        public async Task<IActionResult> GetProjectManagerDetailTasks([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                {
                    return this.ApiBadRequest("Invalid project",
                        new List<string> { "projectId must be a positive integer." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetProjectManagerDetailTasksAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Project detail tasks retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project detail tasks");
            }
        }

        /// <summary>SP_ProjectManagerDashboard flag 1004 — Task status counts (in progress, paused, todo, etc.).</summary>
        [HttpGet("getProjectManagerDetailTaskStatusSummary")]
        [RequirePermission("dash-project", "view")]
        public async Task<IActionResult> GetProjectManagerDetailTaskStatusSummary([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                {
                    return this.ApiBadRequest("Invalid project",
                        new List<string> { "projectId must be a positive integer." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.GetProjectManagerDetailTaskStatusSummaryAsync(clientId, projectId);
                return this.ApiSuccess((object?)result, "Project task status summary retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project task status summary");
            }
        }

        /// <summary>SP_ProjectManagerDashboard flag 1005 — Budget vs labour chart series (four rows).</summary>
        [HttpGet("getProjectManagerDetailBudgetChart")]
        [RequirePermission("dash-project", "view")]
        public async Task<IActionResult> GetProjectManagerDetailBudgetChart([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                {
                    return this.ApiBadRequest("Invalid project",
                        new List<string> { "projectId must be a positive integer." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetProjectManagerDetailBudgetChartAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Project budget chart data retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project budget chart data");
            }
        }

        #endregion

        #region Finance Dashboard (SP_FinanceDashboard: 1020-1025)

        /// <summary>SP_FinanceDashboard flag 1020 — KPI row: budgets, spend, labour variance, net margin (AED).</summary>
        [HttpGet("getFinanceDashboardKpiCards")]
        [RequirePermission("dash-finance", "view")]
        public async Task<IActionResult> GetFinanceDashboardKpiCards([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.GetFinanceKpiCardsAsync(clientId, projectId);
                return this.ApiSuccess((object?)result, "Finance KPI cards retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve finance KPI cards");
            }
        }

        /// <summary>SP_FinanceDashboard flag 1021 — Budgeted labour vs actual by project.</summary>
        [HttpGet("getFinanceLabourBudgetVsActualByProject")]
        [RequirePermission("dash-finance", "view")]
        public async Task<IActionResult> GetFinanceLabourBudgetVsActualByProject([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetFinanceLabourBudgetVsActualByProjectAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Finance labour by project retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve finance labour by project");
            }
        }

        /// <summary>SP_FinanceDashboard flag 1022 — Employee cost structure and recovery (includes <c>employeeName</c>, <c>employeeRole</c>, <c>employeeLabel</c>).</summary>
        [HttpGet("getFinanceEmployeeCostStructure")]
        [RequirePermission("dash-finance", "view")] // names each person with their pay
        public async Task<IActionResult> GetFinanceEmployeeCostStructure([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetFinanceEmployeeCostStructureAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Finance employee cost structure retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve finance employee cost structure");
            }
        }

        /// <summary>SP_FinanceDashboard flag 1023 — Per-project cost centers from project <c>DetailsJson</c> <c>$.finance.costCenters[]</c> (optional <c>projectId</c> filter). Columns: projectId, projectName, costCenterCode, costCenterName, budgeted, actual, usedPct.</summary>
        [HttpGet("getFinanceCostCenterSummary")]
        [RequirePermission("dash-finance", "view")]
        public async Task<IActionResult> GetFinanceCostCenterSummary([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetFinanceCostCenterSummaryAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Finance cost center summary retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve finance cost center summary");
            }
        }

        /// <summary>SP_FinanceDashboard flag 1024 — Employee profitability (current calendar month, timer-based hours).</summary>
        [HttpGet("getFinanceEmployeeProfitability")]
        [RequirePermission("dash-finance", "view")] // names each person with their pay
        public async Task<IActionResult> GetFinanceEmployeeProfitability([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetFinanceEmployeeProfitabilityAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Finance employee profitability retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve finance employee profitability");
            }
        }

        /// <summary>SP_FinanceDashboard flag 1025 — Monthly labour budget vs actual (AED thousands). Optional trendMonthCount 1–24 (default 6).</summary>
        [HttpGet("getFinanceMonthlyLabourBudgetVsActual")]
        [RequirePermission("dash-finance", "view")]
        public async Task<IActionResult> GetFinanceMonthlyLabourBudgetVsActual(
            [FromQuery] int? projectId = null,
            [FromQuery] int? trendMonthCount = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetFinanceMonthlyLabourBudgetVsActualAsync(clientId, projectId, trendMonthCount);
                return this.ApiSuccess(rows, "Finance monthly labour trend retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve finance monthly labour trend");
            }
        }

        #endregion

        #region Management Dashboard (SP_ManagementDashboard: 1100-1107)

        /// <summary>SP_ManagementDashboard flag 1100 — cards: projects, revenue pipeline, labour, net margin, risk, utilization.</summary>
        [HttpGet("getManagementDashboardCards")]
        [RequirePermission("dash-management", "view")]
        public async Task<IActionResult> GetManagementDashboardCards([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.GetManagementDashboardCardsAsync(clientId, projectId);
                return this.ApiSuccess((object?)result, "Management dashboard cards retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve management dashboard cards");
            }
        }

        /// <summary>SP_ManagementDashboard flag 1101 — project portfolio rows.</summary>
        [HttpGet("getManagementProjectPortfolio")]
        public async Task<IActionResult> GetManagementProjectPortfolio([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetManagementProjectPortfolioAsync(clientId, projectId);
                // Everyone's own dashboard reads project progress from here; budget use is for management.
                if (!await RolePermissions.UserCanAsync(HttpContext, "dash-management", "view"))
                    RolePermissions.RemoveFields(rows, "labourVsActualPct");
                return this.ApiSuccess(rows, "Management project portfolio retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve management project portfolio");
            }
        }

        /// <summary>SP_ManagementDashboard flag 1102 — employee utilization list.</summary>
        [HttpGet("getManagementEmployeeUtilization")]
        [RequirePermission("dash-management", "view")]
        public async Task<IActionResult> GetManagementEmployeeUtilization([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetManagementEmployeeUtilizationAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Management employee utilization retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve management employee utilization");
            }
        }

        /// <summary>SP_ManagementDashboard flag 1103 — department scorecard rows.</summary>
        [HttpGet("getManagementDepartmentScorecard")]
        [RequirePermission("dash-management", "view")]
        public async Task<IActionResult> GetManagementDepartmentScorecard([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetManagementDepartmentScorecardAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Management department scorecard retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve management department scorecard");
            }
        }

        /// <summary>SP_ManagementDashboard flag 1104 — risk and action items.</summary>
        [HttpGet("getManagementRiskAndActionItems")]
        [RequirePermission("dash-management", "view")]
        public async Task<IActionResult> GetManagementRiskAndActionItems([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetManagementRiskAndActionItemsAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Management risk and action items retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve management risk and action items");
            }
        }

        /// <summary>SP_ManagementDashboard flag 1105 — labour budget status rows.</summary>
        [HttpGet("getManagementLabourBudgetStatus")]
        [RequirePermission("dash-management", "view")]
        public async Task<IActionResult> GetManagementLabourBudgetStatus([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetManagementLabourBudgetStatusAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Management labour budget status retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve management labour budget status");
            }
        }

        /// <summary>SP_ManagementDashboard flag 1106 — financial summary totals.</summary>
        [HttpGet("getManagementFinancialSummary")]
        [RequirePermission("dash-management", "view")]
        public async Task<IActionResult> GetManagementFinancialSummary([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.GetManagementFinancialSummaryAsync(clientId, projectId);
                return this.ApiSuccess((object?)result, "Management financial summary retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve management financial summary");
            }
        }

        /// <summary>SP_ManagementDashboard flag 1107 — revenue by quarter series.</summary>
        [HttpGet("getManagementRevenueByQuarter")]
        [RequirePermission("dash-management", "view")]
        public async Task<IActionResult> GetManagementRevenueByQuarter([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetManagementRevenueByQuarterAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Management revenue by quarter retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve management revenue by quarter");
            }
        }

        #endregion

        #region Admin / System Dashboard (SP_AdminSystemDashboard: 900–903, 920–923)

        /// <summary>SP_AdminSystemDashboard flag 900 — admin KPI cards (users, teams, roles, departments, uptime, storage).</summary>
        [HttpGet("getAdminDashboardCards")]
        [RequirePermission("dash-admin", "view")]
        public async Task<IActionResult> GetAdminDashboardCards(CancellationToken cancellationToken)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.GetAdminDashboardCardsAsync(clientId, cancellationToken);
                return this.ApiSuccess((object?)result, "Admin dashboard cards retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve admin dashboard cards");
            }
        }

        /// <summary>SP_AdminSystemDashboard flag 901 — client system settings row (JSON columns).</summary>
        [HttpGet("getAdminClientSystemSettings")]
        [RequirePermission("dash-admin", "view")]
        public async Task<IActionResult> GetAdminClientSystemSettings(CancellationToken cancellationToken)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.GetClientSystemSettingsAsync(clientId, cancellationToken);
                return this.ApiSuccess((object?)result, "Client system settings retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve client system settings");
            }
        }

        /// <summary>SP_AdminSystemDashboard flag 902 — insert first client system settings row.</summary>
        [HttpPost("postAdminClientSystemSettings")]
        public async Task<IActionResult> PostAdminClientSystemSettings(
            [FromBody] ClientSystemSettingsUpsertRequest request,
            CancellationToken cancellationToken)
        {
            try
            {
                if (request is null)
                {
                    return this.ApiBadRequest("Request body is required.", new List<string> { "Body cannot be null." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.InsertClientSystemSettingsAsync(clientId, request, cancellationToken);
                return this.ApiCreated((object?)result, "Client system settings created successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create client system settings");
            }
        }

        /// <summary>SP_AdminSystemDashboard flag 903 — update client system settings JSON columns.</summary>
        [HttpPut("putAdminClientSystemSettings")]
        public async Task<IActionResult> PutAdminClientSystemSettings(
            [FromBody] ClientSystemSettingsUpsertRequest request,
            CancellationToken cancellationToken)
        {
            try
            {
                if (request is null)
                {
                    return this.ApiBadRequest("Request body is required.", new List<string> { "Body cannot be null." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.UpdateClientSystemSettingsAsync(clientId, request, cancellationToken);
                return this.ApiSuccess((object?)result, "Client system settings updated successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update client system settings");
            }
        }

        /// <summary>SP_AdminSystemDashboard flag 920 — departments list from mtbl_DepartmentsMaster.</summary>
        [HttpGet("getAdminDepartments")]
        public async Task<IActionResult> GetAdminDepartments(CancellationToken cancellationToken)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var rows = await _employeeDashboardService.GetDepartmentsAsync(clientId, cancellationToken);
                return this.ApiSuccess(rows, "Departments retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve departments");
            }
        }

        /// <summary>SP_AdminSystemDashboard flag 921 — create a department in mtbl_DepartmentsMaster.</summary>
        [HttpPost("postAdminDepartment")]
        public async Task<IActionResult> PostAdminDepartment(
            [FromBody] DepartmentUpsertRequest request,
            CancellationToken cancellationToken)
        {
            try
            {
                if (request is null)
                {
                    return this.ApiBadRequest("Request body is required.", new List<string> { "Body cannot be null." });
                }

                if (string.IsNullOrWhiteSpace(request.DepartmentName))
                {
                    return this.ApiBadRequest("Validation failed", new List<string> { "departmentName is required." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.CreateDepartmentAsync(request, clientId, cancellationToken);
                return this.ApiCreated((object?)result, "Department created successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create department");
            }
        }

        /// <summary>SP_AdminSystemDashboard flag 922 — update department fields by departmentId.</summary>
        [HttpPut("putAdminDepartment/{departmentId:int}")]
        public async Task<IActionResult> PutAdminDepartment(
            [FromRoute] int departmentId,
            [FromBody] DepartmentUpsertRequest request,
            CancellationToken cancellationToken)
        {
            try
            {
                if (request is null)
                {
                    return this.ApiBadRequest("Request body is required.", new List<string> { "Body cannot be null." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.UpdateDepartmentAsync(departmentId, request, clientId, cancellationToken);
                return this.ApiSuccess((object?)result, "Department updated successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update department");
            }
        }

        /// <summary>SP_AdminSystemDashboard flag 923 — soft-delete a department by departmentId.</summary>
        [HttpDelete("deleteAdminDepartment/{departmentId:int}")]
        public async Task<IActionResult> DeleteAdminDepartment(
            [FromRoute] int departmentId,
            [FromQuery] bool? isActive,
            CancellationToken cancellationToken)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var result = await _employeeDashboardService.DeleteDepartmentAsync(departmentId, clientId, isActive, cancellationToken);
                return this.ApiSuccess((object?)result, "Department deleted successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to delete department");
            }
        }

        #endregion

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
    }
}
