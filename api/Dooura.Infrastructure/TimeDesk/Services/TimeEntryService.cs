using System.Data.SqlClient;
using Dooura.Application.TimeDesk.DTOs;
using Dooura.Application.TimeDesk.Interfaces;
using Dooura.Application.Common.Interfaces;
using Dooura.Infrastructure.Common.Data;

namespace Dooura.Infrastructure.TimeDesk.Services
{
    public class TimeEntryService : ITimeEntryService
    {
        private readonly ITenantService _tenantService;
        public TimeEntryService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        public async Task<TimeEntryResponse?> StartTimeEntryAsync(StartTimeEntryRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid) throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 1),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@SessionId", request.SessionId),
                SqlStoredProcedure.InParam("@EntryType", request.EntryType),
                SqlStoredProcedure.InParam("@StartTime", request.StartTime ?? (object)DBNull.Value),
                SqlStoredProcedure.InParam("@Notes", request.Notes ?? (object)DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<TimeEntryResponse>(connection, "SP_TimeEntry", parameters);
        }

        public async Task<TimeEntryResponse?> EndTimeEntryAsync(EndTimeEntryRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid) throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 2),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@SessionId", request.SessionId),
                SqlStoredProcedure.InParam("@EntryType", request.EntryType),
                SqlStoredProcedure.InParam("@EndTime", request.EndTime ?? (object)DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<TimeEntryResponse>(connection, "SP_TimeEntry", parameters);
        }
    }
}
