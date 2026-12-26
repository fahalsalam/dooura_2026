using System;
using System.Collections.Generic;
using System.Data.SqlClient;
using System.Threading.Tasks;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.Reports.Interfaces;
using Dooura.Infrastructure.Common.Data;

namespace Dooura.Infrastructure.Reports.Services
{
    public class ReportService : IReportService
    {
        private readonly ITenantService _tenantService;

        public ReportService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        private async Task<SqlConnection> OpenTenantAsync(long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            return new SqlConnection(tenantContext.ConnectionString);
        }

        /// <summary>Appends @ProjectID only when a project is selected (SPs default it to NULL).</summary>
        private static SqlParameter[] Params(List<SqlParameter> ps, int? projectId)
        {
            if (projectId.HasValue)
                ps.Add(SqlStoredProcedure.InParam("@ProjectID", projectId.Value));
            return ps.ToArray();
        }

        /// <summary>Runs a @ClientID/@FromDate/@ToDate SP, optionally scoped to a project.</summary>
        private async Task<List<dynamic>> RangeSpAsync(long clientId, DateTime fromDate, DateTime toDate, string sp, int? projectId = null)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var ps = new List<SqlParameter>
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@FromDate", fromDate.Date),
                SqlStoredProcedure.InParam("@ToDate", toDate.Date)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, sp, Params(ps, projectId));
        }

        /// <summary>Runs a @ClientID-only SP, optionally scoped to a project.</summary>
        private async Task<List<dynamic>> ClientSpAsync(long clientId, string sp, int? projectId = null)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var ps = new List<SqlParameter> { SqlStoredProcedure.InParam("@ClientID", clientId) };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, sp, Params(ps, projectId));
        }

        public async Task<List<dynamic>> GetTimeLoggedAsync(long clientId, DateTime fromDate, DateTime toDate, int? userId, int? projectId)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@FromDate", fromDate.Date),
                SqlStoredProcedure.InParam("@ToDate", toDate.Date),
                SqlStoredProcedure.InParam("@UserID", userId.HasValue ? userId.Value : (object)DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", projectId.HasValue ? projectId.Value : (object)DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ReportTimeLogged]", parameters);
        }

        public async Task<List<dynamic>> GetAttendanceAsync(long clientId, DateTime fromDate, DateTime toDate, int? userId)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@FromDate", fromDate.Date),
                SqlStoredProcedure.InParam("@ToDate", toDate.Date),
                SqlStoredProcedure.InParam("@UserID", userId.HasValue ? userId.Value : (object)DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ReportAttendance]", parameters);
        }

        public async Task<List<dynamic>> GetLaborCostAsync(long clientId, DateTime fromDate, DateTime toDate, int? userId, int? projectId)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@FromDate", fromDate.Date),
                SqlStoredProcedure.InParam("@ToDate", toDate.Date),
                SqlStoredProcedure.InParam("@UserID", userId.HasValue ? userId.Value : (object)DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", projectId.HasValue ? projectId.Value : (object)DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ReportLaborCost]", parameters);
        }

        public Task<List<dynamic>> GetProjectStatusAsync(long clientId, int? projectId)
            => ClientSpAsync(clientId, "[dbo].[SP_ReportProjectStatus]", projectId);

        public async Task<List<dynamic>> GetLoggedVsEstimatedAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@FromDate", fromDate.Date),
                SqlStoredProcedure.InParam("@ToDate", toDate.Date),
                SqlStoredProcedure.InParam("@ProjectID", projectId.HasValue ? projectId.Value : (object)DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ReportLoggedVsEstimated]", parameters);
        }

        public Task<List<dynamic>> GetOverdueTasksAsync(long clientId, int? projectId)
            => ClientSpAsync(clientId, "[dbo].[SP_ReportOverdueTasks]", projectId);

        public Task<List<dynamic>> GetThroughputAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportThroughput]", projectId);

        public Task<List<dynamic>> GetMeetingsAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportMeetings]", projectId);

        public Task<List<dynamic>> GetWorkloadAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportWorkload]", projectId);

        public Task<List<dynamic>> GetActivityRankingAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportActivityRanking]", projectId);

        public Task<List<dynamic>> GetBillableHoursAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportBillableHours]", projectId);

        public Task<List<dynamic>> GetUnassignedTasksAsync(long clientId, int? projectId)
            => ClientSpAsync(clientId, "[dbo].[SP_ReportUnassignedTasks]", projectId);

        public Task<List<dynamic>> GetBudgetVsActualAsync(long clientId, int? projectId)
            => ClientSpAsync(clientId, "[dbo].[SP_ReportBudgetVsActual]", projectId);

        public Task<List<dynamic>> GetActivityLogAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportActivityLog]", projectId);

        public Task<List<dynamic>> GetPresenceAsync(long clientId)
            => ClientSpAsync(clientId, "[dbo].[SP_ReportPresence]");

        public async Task<List<dynamic>> GetTimesheetAsync(long clientId, DateTime fromDate, DateTime toDate, int? userId, int? projectId)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@FromDate", fromDate.Date),
                SqlStoredProcedure.InParam("@ToDate", toDate.Date),
                SqlStoredProcedure.InParam("@UserID", userId.HasValue ? userId.Value : (object)DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", projectId.HasValue ? projectId.Value : (object)DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ReportTimesheet]", parameters);
        }

        public Task<List<dynamic>> GetDeadlineAdherenceAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportDeadlineAdherence]", projectId);

        public Task<List<dynamic>> GetChangeHistoryAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportChangeHistory]", projectId);

        public Task<List<dynamic>> GetScorecardAsync(long clientId, DateTime fromDate, DateTime toDate, int? projectId)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportScorecard]", projectId);

        public Task<List<dynamic>> GetWorkBreakAsync(long clientId, DateTime fromDate, DateTime toDate)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportWorkBreak]");

        public Task<List<dynamic>> GetProjectProgressAsync(long clientId, int? projectId)
            => ClientSpAsync(clientId, "[dbo].[SP_ReportProjectProgress]", projectId);

        public Task<List<dynamic>> GetUtilizationAsync(long clientId, DateTime fromDate, DateTime toDate)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportUtilization]");

        public Task<List<dynamic>> GetIdleBreakAsync(long clientId, DateTime fromDate, DateTime toDate)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportIdleBreak]");

        public Task<List<dynamic>> GetTeamPerformanceAsync(long clientId, DateTime fromDate, DateTime toDate)
            => RangeSpAsync(clientId, fromDate, toDate, "[dbo].[SP_ReportTeamPerformance]");

        public async Task<List<dynamic>> GetLateShortAsync(long clientId, DateTime fromDate, DateTime toDate, string shiftStart, decimal? standardHours, int utcOffsetMinutes)
        {
            TimeSpan? shift = null;
            if (!string.IsNullOrWhiteSpace(shiftStart) && TimeSpan.TryParse(shiftStart, out var parsed))
                shift = parsed;

            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@FromDate", fromDate.Date),
                SqlStoredProcedure.InParam("@ToDate", toDate.Date),
                SqlStoredProcedure.InParam("@ShiftStart", shift.HasValue ? shift.Value : (object)DBNull.Value),
                SqlStoredProcedure.InParam("@StandardHours", standardHours.HasValue ? standardHours.Value : (object)DBNull.Value),
                SqlStoredProcedure.InParam("@UtcOffsetMinutes", utcOffsetMinutes)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ReportLateShort]", parameters);
        }

        public Task<List<dynamic>> GetBudgetBurnAsync(long clientId, int? projectId)
            => ClientSpAsync(clientId, "[dbo].[SP_ReportBudgetBurn]", projectId);

        public async Task<List<dynamic>> GetMemberDetailAsync(long clientId, long userId, DateTime fromDate, DateTime toDate)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserId", userId),
                SqlStoredProcedure.InParam("@FromDate", fromDate.Date),
                SqlStoredProcedure.InParam("@ToDate", toDate.Date)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ReportMemberDetail]", parameters);
        }

        public async Task<List<dynamic>> GetProjectDetailAsync(long clientId, int projectId)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ReportProjectDetail]", parameters);
        }

        public async Task<List<dynamic>> GetTaskDetailAsync(long clientId, long taskId)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", taskId)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ReportTaskDetail]", parameters);
        }

        public async Task<List<dynamic>> GetSessionDetailAsync(long clientId, long sessionId)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@SessionId", sessionId)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ReportSessionDetail]", parameters);
        }

        public async Task<List<dynamic>> GetEmployeeActivityAsync(long clientId, long userId, int top)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserId", userId),
                SqlStoredProcedure.InParam("@Top", top <= 0 ? 15 : top)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_EmployeeActivityFeed]", parameters);
        }

        public async Task<List<dynamic>> GetEmployeeWeeklyPerformanceAsync(long clientId, long userId, DateTime fromDate, DateTime toDate)
        {
            await using var connection = await OpenTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserId", userId),
                SqlStoredProcedure.InParam("@FromDate", fromDate.Date),
                SqlStoredProcedure.InParam("@ToDate", toDate.Date)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_EmployeeWeeklyPerformance]", parameters);
        }
    }
}
