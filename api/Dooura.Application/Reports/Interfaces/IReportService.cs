using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Dooura.Application.Reports.Interfaces
{
    public interface IReportService
    {
        /// <summary>SP_ReportTimeLogged — per-user logged time over a date range (optional user/project filter).</summary>
        Task<List<dynamic>> GetTimeLoggedAsync(long clientId, DateTime fromDate, DateTime toDate, int? userId, int? projectId);

        /// <summary>SP_ReportAttendance — work-session register over a date range (optional user filter).</summary>
        Task<List<dynamic>> GetAttendanceAsync(long clientId, DateTime fromDate, DateTime toDate, int? userId);

        /// <summary>SP_ReportLaborCost — per-user labor cost (logged hours × hourly rate).</summary>
        Task<List<dynamic>> GetLaborCostAsync(long clientId, DateTime fromDate, DateTime toDate, int? userId, int? projectId);

        /// <summary>SP_ReportProjectStatus — per-project status with task counts.</summary>
        Task<List<dynamic>> GetProjectStatusAsync(long clientId, int? projectId);

        /// <summary>SP_ReportLoggedVsEstimated — per-task logged vs estimated hours.</summary>
        Task<List<dynamic>> GetLoggedVsEstimatedAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId);

        /// <summary>SP_ReportOverdueTasks — tasks past due and not completed.</summary>
        Task<List<dynamic>> GetOverdueTasksAsync(long clientId, int? projectId);

        /// <summary>SP_ReportThroughput — tasks created vs completed per day.</summary>
        Task<List<dynamic>> GetThroughputAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId);

        /// <summary>SP_ReportMeetings — meetings over a date range.</summary>
        Task<List<dynamic>> GetMeetingsAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId);

        /// <summary>SP_ReportWorkload — per-user assigned/completed tasks + logged hours.</summary>
        Task<List<dynamic>> GetWorkloadAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId);

        /// <summary>SP_ReportActivityRanking — per-user activity counts.</summary>
        Task<List<dynamic>> GetActivityRankingAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId);

        /// <summary>SP_ReportBillableHours — logged hours per project.</summary>
        Task<List<dynamic>> GetBillableHoursAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId);

        /// <summary>SP_ReportUnassignedTasks — tasks with no assignee.</summary>
        Task<List<dynamic>> GetUnassignedTasksAsync(long clientId, int? projectId);

        /// <summary>SP_ReportBudgetVsActual — per-project estimated vs actual labor cost.</summary>
        Task<List<dynamic>> GetBudgetVsActualAsync(long clientId, int? projectId);

        /// <summary>SP_ReportActivityLog — org-wide activity feed over a date range.</summary>
        Task<List<dynamic>> GetActivityLogAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId);

        /// <summary>SP_ReportPresence — who is online / has an active session.</summary>
        Task<List<dynamic>> GetPresenceAsync(long clientId);

        /// <summary>SP_ReportTimesheet — per-user per-day logged time.</summary>
        Task<List<dynamic>> GetTimesheetAsync(long clientId, DateTime fromDate, DateTime toDate, int? userId, int? projectId);

        /// <summary>SP_ReportDeadlineAdherence — on-time vs late task completions.</summary>
        Task<List<dynamic>> GetDeadlineAdherenceAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId);

        /// <summary>SP_ReportChangeHistory — field-level edit trail.</summary>
        Task<List<dynamic>> GetChangeHistoryAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId);

        /// <summary>SP_ReportScorecard — per-user combined metrics.</summary>
        Task<List<dynamic>> GetScorecardAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId);

        /// <summary>SP_ReportWorkBreak — per-user working vs break/lunch time.</summary>
        Task<List<dynamic>> GetWorkBreakAsync(long clientId, DateTime fromDate, DateTime toDate);

        /// <summary>SP_ReportProjectProgress — per-project completion + hours.</summary>
        Task<List<dynamic>> GetProjectProgressAsync(long clientId, int? projectId);

        /// <summary>SP_ReportUtilization — attended time vs tracked task time per user.</summary>
        Task<List<dynamic>> GetUtilizationAsync(long clientId, DateTime fromDate, DateTime toDate);

        /// <summary>SP_ReportIdleBreak — per-user working vs idle (break + lunch) time.</summary>
        Task<List<dynamic>> GetIdleBreakAsync(long clientId, DateTime fromDate, DateTime toDate);

        /// <summary>SP_ReportLateShort — late arrivals / short days vs a shift baseline.</summary>
        Task<List<dynamic>> GetLateShortAsync(long clientId, DateTime fromDate, DateTime toDate, string shiftStart, decimal? standardHours, int utcOffsetMinutes);

        /// <summary>SP_ReportBudgetBurn — per-project budget burn / overrun.</summary>
        Task<List<dynamic>> GetBudgetBurnAsync(long clientId, int? projectId);

        /// <summary>SP_ReportTeamPerformance — per-team aggregated productivity.</summary>
        Task<List<dynamic>> GetTeamPerformanceAsync(long clientId, DateTime fromDate, DateTime toDate);

        /// <summary>SP_ReportMemberDetail — per-project time breakdown for one member.</summary>
        Task<List<dynamic>> GetMemberDetailAsync(long clientId, long userId, DateTime fromDate, DateTime toDate);

        /// <summary>SP_ReportProjectDetail — per-member breakdown for one project.</summary>
        Task<List<dynamic>> GetProjectDetailAsync(long clientId, int projectId);

        /// <summary>SP_ReportTaskDetail — full history trail for one task.</summary>
        Task<List<dynamic>> GetTaskDetailAsync(long clientId, long taskId);

        /// <summary>SP_ReportSessionDetail — one work session's full breakdown.</summary>
        Task<List<dynamic>> GetSessionDetailAsync(long clientId, long sessionId);

        /// <summary>SP_EmployeeActivityFeed — a single employee's recent task activity.</summary>
        Task<List<dynamic>> GetEmployeeActivityAsync(long clientId, long userId, int top);

        /// <summary>SP_EmployeeWeeklyPerformance — per-day logged/attended/completed for one employee.</summary>
        Task<List<dynamic>> GetEmployeeWeeklyPerformanceAsync(long clientId, long userId, DateTime fromDate, DateTime toDate);
    }
}
