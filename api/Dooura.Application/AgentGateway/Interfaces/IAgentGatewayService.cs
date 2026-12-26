using Dooura.Application.AgentGateway.DTOs;

namespace Dooura.Application.AgentGateway.Interfaces
{
    /// <summary>
    /// Server side of the monitoring-agent integration. The agent (per PC) authenticates
    /// with a tenant "agent key", pushes activity/screenshot batches, and pulls the user's
    /// currently-running task. Everything is scoped to the tenant the key resolves to.
    /// </summary>
    public interface IAgentGatewayService
    {
        /// <summary>Resolve a Bearer agent key to its tenant ClientID (null if unknown/inactive).</summary>
        Task<long?> ResolveClientIdAsync(string agentKey, CancellationToken ct = default);

        /// <summary>Ingest one {table, rows[]} batch for a tenant. Idempotent per machine+row.</summary>
        Task<AgentSyncResult> SyncAsync(long clientId, string table, string rowsRawJson, CancellationToken ct = default);

        /// <summary>The task whose timer is currently running for the given Windows login, or null.</summary>
        Task<AgentActiveTask?> GetActiveTaskAsync(long clientId, string windowsLogin, CancellationToken ct = default);

        /// <summary>Map (or clear, with null userId) a Windows login to a portal UserId.</summary>
        Task MapUserAsync(long clientId, string windowsLogin, int? userId, CancellationToken ct = default);

        /// <summary>Attach a stored image URL to a screenshot row (upsert by machine+source row).</summary>
        Task SetScreenshotBlobAsync(AgentScreenshotBlob blob, CancellationToken ct = default);

        /// <summary>Windows-login → employee mappings for a tenant (optionally only unmapped/pending).</summary>
        Task<List<AgentMappingDto>> ListMappingsAsync(long clientId, bool onlyUnmapped, CancellationToken ct = default);

        /// <summary>PCs that have reported for a tenant.</summary>
        Task<List<AgentDeviceDto>> ListDevicesAsync(long clientId, CancellationToken ct = default);

        /// <summary>Commands the agent on this PC should apply now (0 or 1: a screenshot-interval update).</summary>
        Task<List<AgentCommandDto>> GetPendingCommandsAsync(long clientId, string machineId, string? hostname, CancellationToken ct = default);

        /// <summary>Record that the agent applied (or failed to apply) a command, so it isn't re-issued.</summary>
        Task AckCommandAsync(long clientId, long commandId, bool success, CancellationToken ct = default);

        /// <summary>Task Activity report: active time + screenshots per task and person.</summary>
        Task<List<AgentTaskReportRow>> GetTaskReportAsync(long clientId, DateTimeOffset from, DateTimeOffset to, int? userId, CancellationToken ct = default);

        /// <summary>Applications and work blocks behind one report line.</summary>
        Task<AgentTaskReportDetail> GetTaskReportDetailAsync(long clientId, AgentTaskReportKey key, CancellationToken ct = default);

        /// <summary>Each person's day as work blocks; active employees without activity come back once with null times.</summary>
        Task<List<AgentTeamDayRow>> GetTeamDayAsync(long clientId, DateTimeOffset from, DateTimeOffset to, CancellationToken ct = default);

        /// <summary>Active time per local day, split by whether a task timer was running.</summary>
        Task<List<AgentDailyActivityRow>> GetDailyActivityAsync(long clientId, DateTimeOffset from, DateTimeOffset to, int tzOffsetMinutes, CancellationToken ct = default);

        /// <summary>Applications by active time, most used first.</summary>
        Task<List<AgentTopAppRow>> GetTopAppsAsync(long clientId, DateTimeOffset from, DateTimeOffset to, int top, CancellationToken ct = default);

        /// <summary>Executable names (lower case) the tenant already has an icon for.</summary>
        Task<List<string>> ListAppIconKeysAsync(long clientId, CancellationToken ct = default);

        /// <summary>Store or replace one program's icon (base64 PNG).</summary>
        Task SaveAppIconAsync(long clientId, string exeKey, string iconBase64, CancellationToken ct = default);

        /// <summary>One person's monitored work over a period: totals, days, apps, websites, windows.</summary>
        Task<AgentEmployeeActivity> GetEmployeeActivityAsync(long clientId, AgentEmployeeQuery query, CancellationToken ct = default);

        /// <summary>The whole company's monitored work over a period: totals, days, people, apps, websites.</summary>
        Task<AgentOverview> GetOverviewAsync(long clientId, DateTimeOffset from, DateTimeOffset to, int tzOffsetMinutes, CancellationToken ct = default);

        /// <summary>Every program the company used in the period.</summary>
        Task<List<AgentScreenshotPersonRow>> ListScreenshotPeopleAsync(long clientId, DateTimeOffset from, DateTimeOffset to, CancellationToken ct = default);
        Task<List<AgentScreenshotListRow>> ListScreenshotsAsync(long clientId, AgentScreenshotQuery query, CancellationToken ct = default);
        Task<List<AgentDeviceHealthRow>> ListDeviceHealthAsync(long clientId, CancellationToken ct = default);
        Task<List<AgentDeviceDetailRow>> GetDeviceDetailAsync(long clientId, string machineId, int tzOffsetMinutes, CancellationToken ct = default);
        /// <summary>The company's enrolment key; one is created the first time it is asked for.</summary>
        Task<string?> GetEnrollmentKeyAsync(long clientId, CancellationToken ct = default);
        Task<AgentIdleReport> GetIdleReportAsync(long clientId, AgentIdleQuery query, CancellationToken ct = default);
        Task<List<AgentIdlePeriodRow>> ListIdlePeriodsAsync(long clientId, AgentIdleQuery query, CancellationToken ct = default);
        Task<AgentProductivity> GetProductivityAsync(long clientId, DateTimeOffset from, DateTimeOffset to, int tzOffsetMinutes, CancellationToken ct = default);
        Task<List<AgentRuleRow>> ListRulesAsync(long clientId, CancellationToken ct = default);
        Task<AgentSaveResult> SaveCategoryAsync(long clientId, AgentCategoryRequest request, CancellationToken ct = default);
        Task<AgentSaveResult> DeleteCategoryAsync(long clientId, int categoryId, CancellationToken ct = default);
        Task<AgentSaveResult> SaveRuleAsync(long clientId, int matchType, string pattern, int categoryId, CancellationToken ct = default);
        Task<AgentSaveResult> DeleteRuleAsync(long clientId, int ruleId, CancellationToken ct = default);
        Task<List<AgentAppListRow>> ListAppsAsync(long clientId, DateTimeOffset from, DateTimeOffset to, CancellationToken ct = default);

        /// <summary>Who used one program, and in which windows.</summary>
        Task<List<AgentUsageDetailRow>> GetAppDetailAsync(long clientId, DateTimeOffset from, DateTimeOffset to, string applicationName, CancellationToken ct = default);

        /// <summary>Every website domain the company visited in the period.</summary>
        Task<List<AgentSiteListRow>> ListSitesAsync(long clientId, DateTimeOffset from, DateTimeOffset to, CancellationToken ct = default);

        /// <summary>Who visited one domain, and which pages (titles only).</summary>
        Task<List<AgentUsageDetailRow>> GetSiteDetailAsync(long clientId, DateTimeOffset from, DateTimeOffset to, string domain, CancellationToken ct = default);

        /// <summary>One person's screenshots, newest first.</summary>
        Task<List<AgentTaskScreenshotRow>> GetEmployeeScreenshotsAsync(long clientId, AgentEmployeeQuery query, int page, int pageSize, CancellationToken ct = default);

        /// <summary>Private file reference of a tenant's screenshot, or null.</summary>
        Task<string?> GetScreenshotReferenceAsync(long clientId, long screenshotId, CancellationToken ct = default);

        /// <summary>Screenshots behind one report line, newest first.</summary>
        Task<List<AgentTaskScreenshotRow>> GetTaskReportScreenshotsAsync(long clientId, AgentTaskReportKey key, int page, int pageSize, CancellationToken ct = default);
    }
}
