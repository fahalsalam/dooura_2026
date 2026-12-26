using System.Data.SqlClient;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.TimeDesk.DTOs;
using Dooura.Application.TimeDesk.Interfaces;
using Dooura.Infrastructure.Common.Data;

namespace Dooura.Infrastructure.TimeDesk.Services
{
    public class TimeDeskService : ITimeDeskService
    {
        private readonly ITenantService _tenantService;
        public TimeDeskService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        public async Task<WorkSessionResponse?> StartSessionAsync(StartWorkSessionRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid) throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 1),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserID", request.UserId),
                SqlStoredProcedure.InParam("@CheckInTime", request.CheckInTime ?? (object)DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<WorkSessionResponse>(connection, "SP_WorkSession", parameters);
        }

        public async Task<WorkSessionResponse?> EndSessionAsync(EndWorkSessionRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid) throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 2),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@SessionId", request.SessionId),
                SqlStoredProcedure.InParam("@CheckOutTime", request.CheckOutTime ?? (object)DBNull.Value),
                SqlStoredProcedure.InParam("@Notes", request.Notes ?? (object)DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<WorkSessionResponse>(connection, "SP_WorkSession", parameters);
        }

        public async Task<List<dynamic>> GetMySessionAsync(long clientId, long userId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid) throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserID", userId)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_MyWorkSession]", parameters);
        }

        // Overload for sessionId
        public async Task<WorkSessionResponse?> GetCurrentSessionAsyncBySessionId(long sessionId, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid) throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 4),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@SessionId", sessionId)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<WorkSessionResponse>(connection, "SP_WorkSession", parameters);
        }
    }
}
