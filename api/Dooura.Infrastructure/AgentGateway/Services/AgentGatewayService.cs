using System.Data.SqlClient;
using System.Text.Json;
using Dooura.Application.AgentGateway.DTOs;
using Dooura.Application.AgentGateway.Interfaces;
using Dooura.Core.Common.Options;
using Dooura.Infrastructure.Common.Data;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Dooura.Infrastructure.AgentGateway.Services
{
    /// <summary>
    /// Stored-procedure backed implementation of the agent gateway. Single database
    /// (db_Dooura), isolated by ClientID — the same model as the rest of the portal.
    /// </summary>
    public class AgentGatewayService : IAgentGatewayService
    {
        private readonly string _connectionString;
        private readonly ILogger<AgentGatewayService> _logger;

        /// <summary>Agent tables that SP_Agent_ImportRaw turns into typed rows (see db/agent_monitoring.sql).</summary>
        private static readonly HashSet<string> ImportedTables = new(StringComparer.OrdinalIgnoreCase)
        {
            "SystemIdleLog", "BrowserHistory", "BrowserEvents", "SearchHistory"
        };

        public AgentGatewayService(IOptions<MultiTenantOptions> tenantOptions, ILogger<AgentGatewayService> logger)
        {
            _connectionString = tenantOptions.Value.DefaultConnectionString;
            _logger = logger;
        }

        public async Task<long?> ResolveClientIdAsync(string agentKey, CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(agentKey)) return null;
            await using var conn = new SqlConnection(_connectionString);
            var row = await SqlStoredProcedure.ExecuteQuerySingleAsync<AgentKeyRow>(
                conn, "[dbo].[SP_Agent_ResolveKey]",
                new[] { SqlStoredProcedure.InParam("@AgentKey", agentKey) }, ct);
            return row?.ClientId;
        }

        public async Task<AgentSyncResult> SyncAsync(long clientId, string table, string rowsRawJson, CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(rowsRawJson)) rowsRawJson = "[]";
            // Wrap the agent's raw rows array untouched inside the proc's JSON contract.
            var tableJson = JsonSerializer.Serialize(table ?? string.Empty);
            var json = $"{{\"clientId\":{clientId},\"table\":{tableJson},\"rows\":{rowsRawJson}}}";

            await using var conn = new SqlConnection(_connectionString);
            var result = await SqlStoredProcedure.ExecuteQuerySingleAsync<AgentSyncResult>(
                conn, "[dbo].[SP_Agent_Sync]",
                new[] { SqlStoredProcedure.InParam("@JsonData", json) }, ct);

            result ??= new AgentSyncResult { Inserted = 0, Received = 0, Message = "no result" };

            // These tables are stored raw by SP_Agent_Sync; move what just arrived into their typed tables.
            // A failure here must not fail the sync: the rows are safe in the raw table and the next call retries.
            if (result.Inserted > 0 && ImportedTables.Contains(table ?? string.Empty))
            {
                try
                {
                    // The helper opens the connection itself, so it gets its own.
                    await using var importConn = new SqlConnection(_connectionString);
                    await SqlStoredProcedure.ExecuteNonQueryAsync(
                        importConn, "[dbo].[SP_Agent_ImportRaw]",
                        new[] { SqlStoredProcedure.InParam("@ClientId", clientId) }, ct);
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    _logger.LogWarning(ex, "Agent import of {Table} failed for client {Client}; will retry on the next sync", table, clientId);
                }
            }
            if (result.Inserted > 0)
                _logger.LogInformation("Agent sync client={Client} table={Table} inserted={N}/{R}",
                    clientId, table, result.Inserted, result.Received);
            return result;
        }

        public async Task<AgentActiveTask?> GetActiveTaskAsync(long clientId, string windowsLogin, CancellationToken ct = default)
        {
            var json = JsonSerializer.Serialize(new { clientId, windowsLogin });
            await using var conn = new SqlConnection(_connectionString);
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<AgentActiveTask>(
                conn, "[dbo].[SP_Agent_ActiveTask]",
                new[] { SqlStoredProcedure.InParam("@JsonData", json) }, ct);
        }

        public async Task MapUserAsync(long clientId, string windowsLogin, int? userId, CancellationToken ct = default)
        {
            var json = JsonSerializer.Serialize(new { clientId, windowsLogin, userId });
            await using var conn = new SqlConnection(_connectionString);
            await SqlStoredProcedure.ExecuteNonQueryAsync(
                conn, "[dbo].[SP_Agent_MapUser]",
                new[] { SqlStoredProcedure.InParam("@JsonData", json) }, ct);
        }

        public async Task<List<AgentMappingDto>> ListMappingsAsync(long clientId, bool onlyUnmapped, CancellationToken ct = default)
        {
            var json = JsonSerializer.Serialize(new { clientId, onlyUnmapped });
            await using var conn = new SqlConnection(_connectionString);
            return await SqlStoredProcedure.ExecuteQueryListAsync<AgentMappingDto>(
                conn, "[dbo].[SP_Agent_Mappings]",
                new[] { SqlStoredProcedure.InParam("@JsonData", json) }, ct);
        }

        public async Task<List<AgentDeviceDto>> ListDevicesAsync(long clientId, CancellationToken ct = default)
        {
            var json = JsonSerializer.Serialize(new { clientId });
            await using var conn = new SqlConnection(_connectionString);
            return await SqlStoredProcedure.ExecuteQueryListAsync<AgentDeviceDto>(
                conn, "[dbo].[SP_Agent_Devices]",
                new[] { SqlStoredProcedure.InParam("@JsonData", json) }, ct);
        }

        public async Task<List<AgentCommandDto>> GetPendingCommandsAsync(long clientId, string machineId, string? hostname, CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(machineId)) return new List<AgentCommandDto>();
            var json = JsonSerializer.Serialize(new { clientId, machineId, hostname });
            await using var conn = new SqlConnection(_connectionString);
            return await SqlStoredProcedure.ExecuteQueryListAsync<AgentCommandDto>(
                conn, "[dbo].[SP_Agent_PendingCommands]",
                new[] { SqlStoredProcedure.InParam("@JsonData", json) }, ct);
        }

        public async Task AckCommandAsync(long clientId, long commandId, bool success, CancellationToken ct = default)
        {
            var json = JsonSerializer.Serialize(new { clientId, commandId, success });
            await using var conn = new SqlConnection(_connectionString);
            await SqlStoredProcedure.ExecuteNonQueryAsync(
                conn, "[dbo].[SP_Agent_AckCommand]",
                new[] { SqlStoredProcedure.InParam("@JsonData", json) }, ct);
        }

        public Task<List<AgentTaskReportRow>> GetTaskReportAsync(long clientId, DateTimeOffset from, DateTimeOffset to, int? userId, CancellationToken ct = default)
            => QueryReportAsync<AgentTaskReportRow>("[dbo].[SP_Agent_TaskReport]",
                new { clientId, fromUtc = Utc(from), toUtc = Utc(to), userId }, ct);

        public Task<List<AgentTeamDayRow>> GetTeamDayAsync(long clientId, DateTimeOffset from, DateTimeOffset to, CancellationToken ct = default)
            => QueryReportAsync<AgentTeamDayRow>("[dbo].[SP_Agent_TeamDay]",
                new { clientId, fromUtc = Utc(from), toUtc = Utc(to) }, ct);

        public Task<List<AgentDailyActivityRow>> GetDailyActivityAsync(long clientId, DateTimeOffset from, DateTimeOffset to, int tzOffsetMinutes, CancellationToken ct = default)
            => QueryReportAsync<AgentDailyActivityRow>("[dbo].[SP_Agent_DailyActivity]",
                new { clientId, fromUtc = Utc(from), toUtc = Utc(to), tzOffsetMinutes }, ct);

        public Task<List<AgentTopAppRow>> GetTopAppsAsync(long clientId, DateTimeOffset from, DateTimeOffset to, int top, CancellationToken ct = default)
            => QueryReportAsync<AgentTopAppRow>("[dbo].[SP_Agent_TopApps]",
                new { clientId, fromUtc = Utc(from), toUtc = Utc(to), top }, ct);

        public async Task<List<string>> ListAppIconKeysAsync(long clientId, CancellationToken ct = default)
            => (await QueryReportAsync<AgentAppIconKeyRow>("[dbo].[SP_Agent_AppIconKeys]", new { clientId }, ct))
                .Select(row => row.ExeKey).ToList();

        public async Task SaveAppIconAsync(long clientId, string exeKey, string iconBase64, CancellationToken ct = default)
        {
            var json = JsonSerializer.Serialize(new { clientId, exeKey, iconBase64 });
            await using var conn = new SqlConnection(_connectionString);
            await SqlStoredProcedure.ExecuteNonQueryAsync(
                conn, "[dbo].[SP_Agent_AppIconSave]",
                new[] { SqlStoredProcedure.InParam("@JsonData", json) }, ct);
        }

        public async Task<AgentEmployeeActivity> GetEmployeeActivityAsync(long clientId, AgentEmployeeQuery query, CancellationToken ct = default)
        {
            var payload = new
            {
                clientId, fromUtc = Utc(query.From), toUtc = Utc(query.To),
                userId = query.UserId, windowsLogin = query.WindowsLogin,
                tzOffsetMinutes = query.TzOffsetMinutes, top = 12
            };
            var summary = QueryReportAsync<AgentEmployeeSummary>("[dbo].[SP_Agent_EmployeeSummary]", payload, ct);
            var days = QueryReportAsync<AgentEmployeeDayRow>("[dbo].[SP_Agent_EmployeeDays]", payload, ct);
            var apps = QueryReportAsync<AgentEmployeeAppRow>("[dbo].[SP_Agent_EmployeeApps]", payload, ct);
            var sites = QueryReportAsync<AgentEmployeeSiteRow>("[dbo].[SP_Agent_EmployeeSites]", payload, ct);
            var titles = QueryReportAsync<AgentEmployeeTitleRow>("[dbo].[SP_Agent_EmployeeTitles]", payload, ct);
            // Blocks only make sense on a day view; a month of them would be thousands of rows nobody can read.
            var timeline = query.To - query.From <= TimeSpan.FromDays(2)
                ? QueryReportAsync<AgentEmployeeTimelineRow>("[dbo].[SP_Agent_EmployeeTimeline]", payload, ct)
                : Task.FromResult(new List<AgentEmployeeTimelineRow>());
            await Task.WhenAll(summary, days, apps, sites, titles, timeline);
            return new AgentEmployeeActivity
            {
                Summary = summary.Result.FirstOrDefault(), Days = days.Result, Timeline = timeline.Result,
                Apps = apps.Result, Sites = sites.Result, Titles = titles.Result
            };
        }

        public async Task<AgentOverview> GetOverviewAsync(long clientId, DateTimeOffset from, DateTimeOffset to, int tzOffsetMinutes, CancellationToken ct = default)
        {
            var payload = new { clientId, fromUtc = Utc(from), toUtc = Utc(to), tzOffsetMinutes, top = 10 };
            var summary = QueryReportAsync<AgentOverviewSummary>("[dbo].[SP_Agent_OverviewSummary]", payload, ct);
            var days = QueryReportAsync<AgentEmployeeDayRow>("[dbo].[SP_Agent_OverviewDays]", payload, ct);
            var people = QueryReportAsync<AgentOverviewPersonRow>("[dbo].[SP_Agent_OverviewPeople]", payload, ct);
            var apps = QueryReportAsync<AgentEmployeeAppRow>("[dbo].[SP_Agent_OverviewApps]", payload, ct);
            var sites = QueryReportAsync<AgentEmployeeSiteRow>("[dbo].[SP_Agent_OverviewSites]", payload, ct);
            await Task.WhenAll(summary, days, people, apps, sites);
            return new AgentOverview
            {
                Summary = summary.Result.FirstOrDefault(), Days = days.Result, People = people.Result,
                Apps = apps.Result, Sites = sites.Result
            };
        }

        public Task<List<AgentScreenshotPersonRow>> ListScreenshotPeopleAsync(long clientId, DateTimeOffset from, DateTimeOffset to, CancellationToken ct = default)
            => QueryReportAsync<AgentScreenshotPersonRow>("[dbo].[SP_Agent_ScreenshotsPeople]", new { clientId, fromUtc = Utc(from), toUtc = Utc(to) }, ct);

        public Task<List<AgentScreenshotListRow>> ListScreenshotsAsync(long clientId, AgentScreenshotQuery query, CancellationToken ct = default)
            => QueryReportAsync<AgentScreenshotListRow>("[dbo].[SP_Agent_ScreenshotsList]",
                new
                {
                    clientId, fromUtc = Utc(query.From), toUtc = Utc(query.To), userId = query.UserId,
                    windowsLogin = query.WindowsLogin, search = query.Search, page = query.Page, pageSize = query.PageSize
                }, ct);

        public Task<List<AgentDeviceHealthRow>> ListDeviceHealthAsync(long clientId, CancellationToken ct = default)
            => QueryReportAsync<AgentDeviceHealthRow>("[dbo].[SP_Agent_DeviceHealth]", new { clientId }, ct);

        public Task<List<AgentDeviceDetailRow>> GetDeviceDetailAsync(long clientId, string machineId, int tzOffsetMinutes, CancellationToken ct = default)
            => QueryReportAsync<AgentDeviceDetailRow>("[dbo].[SP_Agent_DeviceDetail]", new { clientId, machineId, tzOffsetMinutes }, ct);

        public async Task<string?> GetEnrollmentKeyAsync(long clientId, CancellationToken ct = default)
            => (await QueryReportAsync<AgentEnrollmentKeyRow>("[dbo].[SP_Agent_EnrollmentKey]", new { clientId }, ct)).FirstOrDefault()?.AgentKey;

        public async Task<AgentIdleReport> GetIdleReportAsync(long clientId, AgentIdleQuery query, CancellationToken ct = default)
        {
            var payload = new { clientId, fromUtc = Utc(query.From), toUtc = Utc(query.To), tzOffsetMinutes = query.TzOffsetMinutes, minSeconds = query.MinSeconds };
            var days = QueryReportAsync<AgentIdleDayRow>("[dbo].[SP_Agent_IdleDays]", payload, ct);
            var people = QueryReportAsync<AgentIdlePersonRow>("[dbo].[SP_Agent_IdlePeople]", payload, ct);
            await Task.WhenAll(days, people);
            return new AgentIdleReport { Days = days.Result, People = people.Result };
        }

        public Task<List<AgentIdlePeriodRow>> ListIdlePeriodsAsync(long clientId, AgentIdleQuery query, CancellationToken ct = default)
            => QueryReportAsync<AgentIdlePeriodRow>("[dbo].[SP_Agent_IdlePeriods]",
                new
                {
                    clientId, fromUtc = Utc(query.From), toUtc = Utc(query.To), tzOffsetMinutes = query.TzOffsetMinutes,
                    minSeconds = query.MinSeconds, userId = query.UserId, windowsLogin = query.WindowsLogin,
                    page = query.Page, pageSize = query.PageSize
                }, ct);

        public async Task<AgentProductivity> GetProductivityAsync(long clientId, DateTimeOffset from, DateTimeOffset to, int tzOffsetMinutes, CancellationToken ct = default)
        {
            var payload = new { clientId, fromUtc = Utc(from), toUtc = Utc(to), tzOffsetMinutes };
            var days = QueryReportAsync<AgentEmployeeDayRow>("[dbo].[SP_Agent_OverviewDays]", payload, ct);
            var people = QueryReportAsync<AgentProductivityPersonRow>("[dbo].[SP_Agent_ProductivityPeople]", payload, ct);
            var categories = QueryReportAsync<AgentCategoryRow>("[dbo].[SP_Agent_ProductivityCategories]", payload, ct);
            var tasks = QueryReportAsync<AgentProductivityTaskRow>("[dbo].[SP_Agent_ProductivityTasks]", payload, ct);
            await Task.WhenAll(days, people, categories, tasks);
            return new AgentProductivity { Days = days.Result, People = people.Result, Categories = categories.Result, Tasks = tasks.Result };
        }

        public Task<List<AgentRuleRow>> ListRulesAsync(long clientId, CancellationToken ct = default)
            => QueryReportAsync<AgentRuleRow>("[dbo].[SP_Agent_RulesList]", new { clientId }, ct);

        public Task<AgentSaveResult> SaveCategoryAsync(long clientId, AgentCategoryRequest request, CancellationToken ct = default)
            => SaveAsync("[dbo].[SP_Agent_CategorySave]",
                new { clientId, categoryId = request.CategoryId, name = request.Name, rating = request.Rating, color = request.Color }, ct);

        public Task<AgentSaveResult> DeleteCategoryAsync(long clientId, int categoryId, CancellationToken ct = default)
            => SaveAsync("[dbo].[SP_Agent_CategoryDelete]", new { clientId, categoryId }, ct);

        public Task<AgentSaveResult> SaveRuleAsync(long clientId, int matchType, string pattern, int categoryId, CancellationToken ct = default)
            => SaveAsync("[dbo].[SP_Agent_RuleSave]", new { clientId, matchType, pattern, categoryId }, ct);

        public Task<AgentSaveResult> DeleteRuleAsync(long clientId, int ruleId, CancellationToken ct = default)
            => SaveAsync("[dbo].[SP_Agent_RuleDelete]", new { clientId, ruleId }, ct);

        private async Task<AgentSaveResult> SaveAsync(string procedure, object payload, CancellationToken ct)
            => (await QueryReportAsync<AgentSaveResult>(procedure, payload, ct)).FirstOrDefault()
               ?? new AgentSaveResult { Ok = false, Message = "Nothing was saved." };

        public Task<List<AgentAppListRow>> ListAppsAsync(long clientId, DateTimeOffset from, DateTimeOffset to, CancellationToken ct = default)
            => QueryReportAsync<AgentAppListRow>("[dbo].[SP_Agent_AppsList]", new { clientId, fromUtc = Utc(from), toUtc = Utc(to) }, ct);

        public Task<List<AgentUsageDetailRow>> GetAppDetailAsync(long clientId, DateTimeOffset from, DateTimeOffset to, string applicationName, CancellationToken ct = default)
            => QueryReportAsync<AgentUsageDetailRow>("[dbo].[SP_Agent_AppDetail]",
                new { clientId, fromUtc = Utc(from), toUtc = Utc(to), applicationName }, ct);

        public Task<List<AgentSiteListRow>> ListSitesAsync(long clientId, DateTimeOffset from, DateTimeOffset to, CancellationToken ct = default)
            => QueryReportAsync<AgentSiteListRow>("[dbo].[SP_Agent_SitesList]", new { clientId, fromUtc = Utc(from), toUtc = Utc(to) }, ct);

        public Task<List<AgentUsageDetailRow>> GetSiteDetailAsync(long clientId, DateTimeOffset from, DateTimeOffset to, string domain, CancellationToken ct = default)
            => QueryReportAsync<AgentUsageDetailRow>("[dbo].[SP_Agent_SiteDetail]",
                new { clientId, fromUtc = Utc(from), toUtc = Utc(to), domain }, ct);

        public Task<List<AgentTaskScreenshotRow>> GetEmployeeScreenshotsAsync(long clientId, AgentEmployeeQuery query, int page, int pageSize, CancellationToken ct = default)
            => QueryReportAsync<AgentTaskScreenshotRow>("[dbo].[SP_Agent_EmployeeScreenshots]",
                new
                {
                    clientId, fromUtc = Utc(query.From), toUtc = Utc(query.To),
                    userId = query.UserId, windowsLogin = query.WindowsLogin, page, pageSize
                }, ct);

        public async Task<AgentTaskReportDetail> GetTaskReportDetailAsync(long clientId, AgentTaskReportKey key, CancellationToken ct = default)
        {
            var payload = new
            {
                clientId, fromUtc = Utc(key.From), toUtc = Utc(key.To),
                taskId = key.TaskId, userId = key.UserId, windowsLogin = key.WindowsLogin
            };
            var apps = QueryReportAsync<AgentTaskAppRow>("[dbo].[SP_Agent_TaskReportApps]", payload, ct);
            var timeline = QueryReportAsync<AgentTaskTimelineRow>("[dbo].[SP_Agent_TaskReportTimeline]", payload, ct);
            await Task.WhenAll(apps, timeline);
            return new AgentTaskReportDetail { Apps = apps.Result, Timeline = timeline.Result };
        }

        public Task<List<AgentTaskScreenshotRow>> GetTaskReportScreenshotsAsync(long clientId, AgentTaskReportKey key, int page, int pageSize, CancellationToken ct = default)
            => QueryReportAsync<AgentTaskScreenshotRow>("[dbo].[SP_Agent_TaskReportScreenshots]",
                new
                {
                    clientId, fromUtc = Utc(key.From), toUtc = Utc(key.To),
                    taskId = key.TaskId, userId = key.UserId, windowsLogin = key.WindowsLogin, page, pageSize
                }, ct);

        public async Task<string?> GetScreenshotReferenceAsync(long clientId, long screenshotId, CancellationToken ct = default)
            => (await QueryReportAsync<AgentScreenshotReferenceRow>("[dbo].[SP_Agent_ScreenshotReference]",
                new { clientId, screenshotId }, ct)).FirstOrDefault()?.Reference;

        private static string Utc(DateTimeOffset d) =>
            d.UtcDateTime.ToString("yyyy-MM-ddTHH:mm:ss.fff", System.Globalization.CultureInfo.InvariantCulture);

        private async Task<List<T>> QueryReportAsync<T>(string procedure, object payload, CancellationToken ct) where T : class, new()
        {
            await using var conn = new SqlConnection(_connectionString);
            return await SqlStoredProcedure.ExecuteQueryListAsync<T>(conn, procedure,
                new[] { SqlStoredProcedure.InParam("@JsonData", JsonSerializer.Serialize(payload)) }, ct);
        }

        public async Task SetScreenshotBlobAsync(AgentScreenshotBlob b, CancellationToken ct = default)
        {
            var payload = new
            {
                clientId = b.ClientId, machineId = b.MachineId, sourceRowId = b.SourceRowId,
                blobUrl = b.BlobUrl, userName = b.UserName, width = b.Width, height = b.Height,
                imageFormat = b.ImageFormat, imageSizeBytes = b.ImageSizeBytes,
                windowCaption = b.WindowCaption, captureContext = b.CaptureContext,
                taskId = b.TaskId, taskName = b.TaskName, eventTime = b.EventTime
            };
            var json = JsonSerializer.Serialize(payload);
            await using var conn = new SqlConnection(_connectionString);
            await SqlStoredProcedure.ExecuteNonQueryAsync(
                conn, "[dbo].[SP_Agent_ScreenshotBlob]",
                new[] { SqlStoredProcedure.InParam("@JsonData", json) }, ct);
        }
    }
}
