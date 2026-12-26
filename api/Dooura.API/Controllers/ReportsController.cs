using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Dooura.API.Common.Extensions;
using Dooura.API.Common.Security;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.Reports.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/reports")]
    [Authorize]
    [RequireReportPermission]
    public class ReportsController : ControllerBase
    {
        private readonly IReportService _reportService;
        private readonly ITenantService _tenantService;

        public ReportsController(IReportService reportService, ITenantService tenantService)
        {
            _reportService = reportService;
            _tenantService = tenantService;
        }

        /// <summary>SP_ReportTimeLogged — per-user logged time over a date range.</summary>
        [HttpGet("time-logged")]
        [ReportPermission("time-logged")]
        public Task<IActionResult> GetTimeLogged([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate,
            [FromQuery] int? userId = null, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetTimeLoggedAsync(cid, fromDate, toDate, userId, projectId), "time logged");

        /// <summary>SP_ReportAttendance — work-session register over a date range.</summary>
        [HttpGet("attendance")]
        [ReportPermission("attendance-register")]
        public Task<IActionResult> GetAttendance([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate, [FromQuery] int? userId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetAttendanceAsync(cid, fromDate, toDate, userId), "attendance");

        /// <summary>SP_ReportLaborCost — per-user labor cost (logged hours × hourly rate).</summary>
        [HttpGet("labor-cost")]
        [ReportPermission("labor-cost")]
        public Task<IActionResult> GetLaborCost([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate,
            [FromQuery] int? userId = null, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetLaborCostAsync(cid, fromDate, toDate, userId, projectId), "labor cost");

        /// <summary>SP_ReportProjectStatus — per-project status with task counts.</summary>
        [HttpGet("project-status")]
        [ReportPermission("project-status")]
        public Task<IActionResult> GetProjectStatus([FromQuery] int? projectId = null)
            => Client((cid) => _reportService.GetProjectStatusAsync(cid, projectId), "project status");

        /// <summary>SP_ReportLoggedVsEstimated — per-task logged vs estimated hours.</summary>
        [HttpGet("logged-vs-estimated")]
        [ReportPermission("logged-vs-estimated")]
        public Task<IActionResult> GetLoggedVsEstimated([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetLoggedVsEstimatedAsync(cid, fromDate, toDate, projectId), "logged vs estimated");

        /// <summary>SP_ReportOverdueTasks — tasks past due and not completed.</summary>
        [HttpGet("overdue-tasks")]
        [ReportPermission("overdue-tasks")]
        public Task<IActionResult> GetOverdueTasks([FromQuery] int? projectId = null)
            => Client((cid) => _reportService.GetOverdueTasksAsync(cid, projectId), "overdue tasks");

        /// <summary>SP_ReportThroughput — tasks created vs completed per day.</summary>
        [HttpGet("throughput")]
        [ReportPermission("throughput")]
        public Task<IActionResult> GetThroughput([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetThroughputAsync(cid, fromDate, toDate, projectId), "throughput");

        /// <summary>SP_ReportMeetings — meetings over a date range.</summary>
        [HttpGet("meetings")]
        [ReportPermission("meetings-summary")]
        public Task<IActionResult> GetMeetings([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetMeetingsAsync(cid, fromDate, toDate, projectId), "meetings");

        /// <summary>SP_ReportWorkload — per-user assigned/completed tasks + logged hours.</summary>
        [HttpGet("workload")]
        [ReportPermission("workload-balance")]
        public Task<IActionResult> GetWorkload([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetWorkloadAsync(cid, fromDate, toDate, projectId), "workload");

        /// <summary>SP_ReportActivityRanking — per-user activity counts.</summary>
        [HttpGet("activity-ranking")]
        [ReportPermission("activity-ranking")]
        public Task<IActionResult> GetActivityRanking([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetActivityRankingAsync(cid, fromDate, toDate, projectId), "activity ranking");

        /// <summary>SP_ReportBillableHours — logged hours per project.</summary>
        [HttpGet("billable-hours")]
        [ReportPermission("billable-hours")]
        public Task<IActionResult> GetBillableHours([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetBillableHoursAsync(cid, fromDate, toDate, projectId), "billable hours");

        /// <summary>SP_ReportUnassignedTasks — tasks with no assignee.</summary>
        [HttpGet("unassigned-tasks")]
        [ReportPermission("unassigned-tasks")]
        public Task<IActionResult> GetUnassignedTasks([FromQuery] int? projectId = null)
            => Client((cid) => _reportService.GetUnassignedTasksAsync(cid, projectId), "unassigned tasks");

        /// <summary>SP_ReportBudgetVsActual — per-project estimated vs actual labor cost.</summary>
        [HttpGet("budget-vs-actual")]
        [ReportPermission("budget-vs-actual")]
        public Task<IActionResult> GetBudgetVsActual([FromQuery] int? projectId = null)
            => Client((cid) => _reportService.GetBudgetVsActualAsync(cid, projectId), "budget vs actual");

        /// <summary>SP_ReportActivityLog — org-wide activity feed.</summary>
        [HttpGet("activity-log")]
        [ReportPermission("org-activity-log")]
        public Task<IActionResult> GetActivityLog([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetActivityLogAsync(cid, fromDate, toDate, projectId), "activity log");

        /// <summary>SP_ReportPresence — who is online / has an active session.</summary>
        [HttpGet("presence")]
        [ReportPermission("presence")]
        public Task<IActionResult> GetPresence()
            => Client((cid) => _reportService.GetPresenceAsync(cid), "presence");

        /// <summary>SP_ReportTimesheet — per-user per-day logged time.</summary>
        [HttpGet("timesheet")]
        [ReportPermission("timesheet")]
        public Task<IActionResult> GetTimesheet([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate,
            [FromQuery] int? userId = null, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetTimesheetAsync(cid, fromDate, toDate, userId, projectId), "timesheet");

        /// <summary>SP_ReportDeadlineAdherence — on-time vs late task completions.</summary>
        [HttpGet("deadline-adherence")]
        [ReportPermission("deadline-adherence")]
        public Task<IActionResult> GetDeadlineAdherence([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetDeadlineAdherenceAsync(cid, fromDate, toDate, projectId), "deadline adherence");

        /// <summary>SP_ReportChangeHistory — field-level edit trail.</summary>
        [HttpGet("change-history")]
        [ReportPermission("change-history")]
        public Task<IActionResult> GetChangeHistory([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetChangeHistoryAsync(cid, fromDate, toDate, projectId), "change history");

        /// <summary>SP_ReportScorecard — per-user combined metrics.</summary>
        [HttpGet("scorecard")]
        [ReportPermission("individual-scorecard")]
        public Task<IActionResult> GetScorecard([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate, [FromQuery] int? projectId = null)
            => Range(fromDate, toDate, (cid) => _reportService.GetScorecardAsync(cid, fromDate, toDate, projectId), "scorecard");

        /// <summary>SP_ReportWorkBreak — per-user working vs break/lunch time.</summary>
        [HttpGet("work-break")]
        [ReportPermission("work-vs-break")]
        public Task<IActionResult> GetWorkBreak([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate)
            => Range(fromDate, toDate, (cid) => _reportService.GetWorkBreakAsync(cid, fromDate, toDate), "working vs break");

        /// <summary>SP_ReportProjectProgress — per-project completion + hours.</summary>
        [HttpGet("project-progress")]
        [ReportPermission("project-progress")]
        public Task<IActionResult> GetProjectProgress([FromQuery] int? projectId = null)
            => Client((cid) => _reportService.GetProjectProgressAsync(cid, projectId), "project progress");

        /// <summary>SP_ReportUtilization — attended time vs tracked task time per user.</summary>
        [HttpGet("utilization")]
        [ReportPermission("utilization")]
        public Task<IActionResult> GetUtilization([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate)
            => Range(fromDate, toDate, (cid) => _reportService.GetUtilizationAsync(cid, fromDate, toDate), "utilization");

        /// <summary>SP_ReportIdleBreak — per-user working vs idle (break + lunch) time.</summary>
        [HttpGet("idle-break")]
        [ReportPermission("idle-break")]
        public Task<IActionResult> GetIdleBreak([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate)
            => Range(fromDate, toDate, (cid) => _reportService.GetIdleBreakAsync(cid, fromDate, toDate), "idle / break");

        /// <summary>SP_ReportTeamPerformance — per-team aggregated productivity.</summary>
        [HttpGet("team-performance")]
        [ReportPermission("team-performance")]
        public Task<IActionResult> GetTeamPerformance([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate)
            => Range(fromDate, toDate, (cid) => _reportService.GetTeamPerformanceAsync(cid, fromDate, toDate), "team performance");

        /// <summary>SP_ReportLateShort — late arrivals / short days vs a shift baseline.</summary>
        [HttpGet("late-short")]
        [ReportPermission("late-short")]
        public async Task<IActionResult> GetLateShort([FromQuery] DateTime fromDate, [FromQuery] DateTime toDate,
            [FromQuery] string shiftStart = null, [FromQuery] decimal? standardHours = null,
            [FromQuery] int utcOffsetMinutes = 0)
        {
            try
            {
                if (fromDate == default || toDate == default)
                    return this.ApiBadRequest("Invalid request", new List<string> { "fromDate and toDate are required." });
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
                var result = await _reportService.GetLateShortAsync(clientId, fromDate, toDate, shiftStart, standardHours, Math.Clamp(utcOffsetMinutes, -840, 840));
                return this.ApiSuccess(result, "Late / short-day report retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            { return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message }); }
            catch (Exception ex) { return this.ApiException(ex, "Failed to retrieve late / short-day report"); }
        }

        /// <summary>SP_ReportBudgetBurn — per-project budget burn / overrun.</summary>
        [HttpGet("budget-burn")]
        [ReportPermission("budget-burn")]
        public Task<IActionResult> GetBudgetBurn([FromQuery] int? projectId = null)
            => Client((cid) => _reportService.GetBudgetBurnAsync(cid, projectId), "budget burn");

        /// <summary>SP_ReportMemberDetail — per-project time breakdown for one member.</summary>
        [HttpGet("member-detail")]
        [ReportPermission("activity-ranking", "individual-scorecard", "labor-cost", "time-logged", "utilization", "workload-balance")]
        public async Task<IActionResult> GetMemberDetail([FromQuery] long userId, [FromQuery] DateTime fromDate, [FromQuery] DateTime toDate)
        {
            try
            {
                if (userId <= 0 || fromDate == default || toDate == default)
                    return this.ApiBadRequest("Invalid request", new List<string> { "userId, fromDate and toDate are required." });
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
                var result = await _reportService.GetMemberDetailAsync(clientId, userId, fromDate, toDate);
                return this.ApiSuccess(result, "Member detail retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            { return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message }); }
            catch (Exception ex) { return this.ApiException(ex, "Failed to retrieve member detail"); }
        }

        /// <summary>SP_ReportProjectDetail — per-member breakdown for one project.</summary>
        [HttpGet("project-detail")]
        [ReportPermission("billable-hours", "budget-burn", "budget-vs-actual", "project-progress", "project-status")]
        public async Task<IActionResult> GetProjectDetail([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                    return this.ApiBadRequest("Invalid request", new List<string> { "projectId is required." });
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
                var result = await _reportService.GetProjectDetailAsync(clientId, projectId);
                return this.ApiSuccess(result, "Project detail retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            { return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message }); }
            catch (Exception ex) { return this.ApiException(ex, "Failed to retrieve project detail"); }
        }

        /// <summary>SP_ReportTaskDetail — full history trail for one task.</summary>
        [HttpGet("task-detail")]
        [ReportPermission("deadline-adherence", "logged-vs-estimated", "overdue-tasks", "unassigned-tasks")]
        public async Task<IActionResult> GetTaskDetail([FromQuery] long taskId)
        {
            try
            {
                if (taskId <= 0)
                    return this.ApiBadRequest("Invalid request", new List<string> { "taskId is required." });
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
                var result = await _reportService.GetTaskDetailAsync(clientId, taskId);
                return this.ApiSuccess(result, "Task detail retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            { return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message }); }
            catch (Exception ex) { return this.ApiException(ex, "Failed to retrieve task detail"); }
        }

        /// <summary>SP_ReportSessionDetail — one work session's full breakdown.</summary>
        [HttpGet("session-detail")]
        [ReportPermission("attendance-register", "late-short")]
        public async Task<IActionResult> GetSessionDetail([FromQuery] long sessionId)
        {
            try
            {
                if (sessionId <= 0)
                    return this.ApiBadRequest("Invalid request", new List<string> { "sessionId is required." });
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
                var result = await _reportService.GetSessionDetailAsync(clientId, sessionId);
                return this.ApiSuccess(result, "Session detail retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            { return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message }); }
            catch (Exception ex) { return this.ApiException(ex, "Failed to retrieve session detail"); }
        }

        /// <summary>Shared handler for @ClientID/@FromDate/@ToDate reports.</summary>
        private async Task<IActionResult> Range(
            DateTime fromDate, DateTime toDate, Func<long, Task<List<dynamic>>> fetch, string label)
        {
            try
            {
                if (fromDate == default || toDate == default)
                    return this.ApiBadRequest("Invalid request", new List<string> { "fromDate and toDate are required." });
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
                var result = await fetch(clientId);
                return this.ApiSuccess(result, $"{label} report retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            { return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message }); }
            catch (Exception ex) { return this.ApiException(ex, $"Failed to retrieve {label} report"); }
        }

        /// <summary>Shared handler for @ClientID-only reports.</summary>
        private async Task<IActionResult> Client(Func<long, Task<List<dynamic>>> fetch, string label)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
                var result = await fetch(clientId);
                return this.ApiSuccess(result, $"{label} report retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            { return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message }); }
            catch (Exception ex) { return this.ApiException(ex, $"Failed to retrieve {label} report"); }
        }

        private bool TryGetClientId(out long clientId)
        {
            clientId = 0;
            var claim = User.FindFirst("ClientId")?.Value;
            return !string.IsNullOrEmpty(claim) && long.TryParse(claim, out clientId);
        }
    }
}
