using System.Data.SqlClient;
using Dooura.Application.Analytics.DTOs;
using Dooura.Application.Analytics.Interfaces;
using Dooura.Infrastructure.Common.Data;
using Microsoft.Extensions.Configuration;

namespace Dooura.Infrastructure.Analytics.Services
{
    public class AnalyticsService : IAnalyticsService
    {
        private readonly string _connectionString;

        public AnalyticsService(IConfiguration configuration)
        {
            // AnalyticsConnection is optional: it exists so reporting can be pointed
            // at a read replica later. It has always held a byte-for-byte copy of the
            // main connection string, so it now falls back instead of being a second
            // place to keep the same credentials in sync.
            _connectionString = configuration.GetConnectionString("AnalyticsConnection")
                ?? configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException(
                    "No connection string found: set ConnectionStrings:DefaultConnection.");
        }

        public async Task<DeviceRealtimeActivityResponse?> GetDeviceRealtimeActivityAsync(GetDeviceRealtimeActivityRequest request, long clientId)
        {
            await using var connection = new SqlConnection(_connectionString);

            // Device activity is keyed by SystemID only. Tie it to the caller's company
            // through the employee the device is assigned to, so one company cannot read
            // another company's devices by guessing a SystemID.
            if (!await IsDeviceInCompanyAsync(connection, request.SystemID, clientId))
                return null;

            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@SystemID", request.SystemID),
                SqlStoredProcedure.InParam("@MinutesBack", request.MinutesBack)
            };

            await connection.OpenAsync();
            await using var cmd = SqlStoredProcedure.CreateCommand(connection, "sp_GetDeviceRealtimeActivity", parameters);
            await using var reader = await cmd.ExecuteReaderAsync();

            var response = new DeviceRealtimeActivityResponse();

            // Read result set 1: Current Active Application (TOP 1)
            if (await reader.ReadAsync())
                response.CurrentActiveApplication = SqlStoredProcedure.MapCurrentRowTo<CurrentActiveApplication>(reader);

            await reader.NextResultAsync();

            // Read result set 2: Recent Activity Timeline
            while (await reader.ReadAsync())
                response.RecentActivity.Add(SqlStoredProcedure.MapCurrentRowTo<RecentActivityItem>(reader));

            await reader.NextResultAsync();

            // Read result set 3: Current Session Summary
            if (await reader.ReadAsync())
                response.SessionSummary = SqlStoredProcedure.MapCurrentRowTo<SessionSummary>(reader);

            await reader.NextResultAsync();

            // Read result set 4: Top Applications in Current Session
            var topApplicationsList = new List<TopApplication>();
            while (await reader.ReadAsync())
                topApplicationsList.Add(SqlStoredProcedure.MapCurrentRowTo<TopApplication>(reader));

            // Group by ApplicationName only (projects will be sub-array)
            response.TopApplications = topApplicationsList
                .GroupBy(app => app.ApplicationName ?? string.Empty)
                .Select(group => new TopApplicationGrouped
                {
                    ApplicationName = group.Key,
                    FileCategory = group.First().FileCategory, // Take FileCategory from first item (usually same for all)
                    TotalMinutesUsed = group.Sum(app => app.MinutesUsed ?? 0),
                    TotalActivityCount = group.Sum(app => app.ActivityCount),
                    LastUsed = group.Max(app => app.LastUsed),
                    Projects = group
                        .OrderByDescending(app => app.MinutesUsed ?? 0)
                        .Select(app => new TopApplicationProject
                        {
                            Project = app.Project,
                            MinutesUsed = app.MinutesUsed,
                            ActivityCount = app.ActivityCount,
                            LastUsed = app.LastUsed
                        })
                        .ToList()
                })
                .OrderByDescending(app => app.TotalMinutesUsed ?? 0)
                .ToList();

            await reader.NextResultAsync();

            // Read result set 5: System Idle Logs
            var systemIdleLogsList = new List<SystemIdleLogEntry>();
            while (await reader.ReadAsync())
                systemIdleLogsList.Add(SqlStoredProcedure.MapCurrentRowTo<SystemIdleLogEntry>(reader));

            // Group and summarize idle logs
            response.SystemIdleLogs = new SystemIdleLogGrouped
            {
                IdlePeriods = systemIdleLogsList
                    .OrderByDescending(log => log.IdleStart)
                    .ToList(),
                Summary = new SystemIdleLogSummary
                {
                    TotalIdlePeriods = systemIdleLogsList.Count,
                    TotalIdleMinutes = systemIdleLogsList.Sum(log => (decimal?)(log.IdleDurationSeconds ?? 0) / 60),
                    AverageIdleMinutes = systemIdleLogsList.Count > 0
                        ? systemIdleLogsList.Average(log => (decimal?)(log.IdleDurationSeconds ?? 0) / 60)
                        : 0,
                    LongestIdleMinutes = systemIdleLogsList.Any()
                        ? systemIdleLogsList.Max(log => (decimal?)(log.IdleDurationSeconds ?? 0) / 60)
                        : 0,
                    ShortestIdleMinutes = systemIdleLogsList.Any()
                        ? systemIdleLogsList.Min(log => (decimal?)(log.IdleDurationSeconds ?? 0) / 60)
                        : 0,
                    FirstIdleStart = systemIdleLogsList.Any()
                        ? systemIdleLogsList.Min(log => log.IdleStart)
                        : null,
                    LastIdleEnd = systemIdleLogsList.Any()
                        ? systemIdleLogsList.Max(log => log.IdleEnd)
                        : null
                }
            };

            return response;
        }

        private static async Task<bool> IsDeviceInCompanyAsync(SqlConnection connection, string systemId, long clientId)
        {
            if (clientId <= 0 || string.IsNullOrWhiteSpace(systemId)) return false;

            await connection.OpenAsync();
            await using var cmd = new SqlCommand(
                "SELECT 1 FROM dbo.mtbl_UsersMaster WHERE ClientID = @c AND DeviceName = @d AND IsActive = 1",
                connection);
            cmd.Parameters.AddWithValue("@c", clientId);
            cmd.Parameters.AddWithValue("@d", systemId.Trim());
            var found = await cmd.ExecuteScalarAsync() is not null;
            await connection.CloseAsync();
            return found;
        }
    }
}
