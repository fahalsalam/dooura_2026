using System.Data.SqlClient;
using Dooura.Application.TeamMaster.DTOs;
using Dooura.Application.TeamMaster.Interfaces;
using Dooura.Application.Common.Interfaces;
using Dooura.Infrastructure.Common.Data;
using Newtonsoft.Json;

namespace Dooura.Infrastructure.TeamMaster.Services
{
    public class TeamService : ITeamService
    {
        private readonly ITenantService _tenantService;

        public TeamService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        public async Task<int> CreateTeamAsync(CreateTeamRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);

            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 200),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@JsonData", JsonConvert.SerializeObject(new
                {
                    teamName = request.TeamName,
                    memberIds = request.MemberIds ?? new List<int>(),
                    managerId = request.ManagerId
                }))
            };

            await connection.OpenAsync();
            await using var cmd = SqlStoredProcedure.CreateCommand(connection, "[dbo].[SP_Masters]", parameters);
            await using var reader = await cmd.ExecuteReaderAsync();
            var row = await SqlStoredProcedure.ReadFirstRowAsDictionaryAsync(reader);
            return row == null ? 0 : SqlStoredProcedure.GetInt32(row, "TeamId", "TeamID");
        }

        public async Task<List<dynamic>> GetAllTeamsAsync(long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);

            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 201),
                SqlStoredProcedure.InParam("@ClientID", clientId)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_Masters]", parameters);
        }

        public async Task<dynamic> UpdateTeamAsync(int teamId, UpdateTeamRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);

            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var jsonData = new Dictionary<string, object?>();
            if (request.TeamName != null)
                jsonData["teamName"] = request.TeamName;
            if (request.MemberIds != null)
                jsonData["memberIds"] = request.MemberIds;
            if (request.ManagerId != null)
                jsonData["managerId"] = request.ManagerId;

            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 202),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TeamID", teamId),
                SqlStoredProcedure.InParam("@JsonData", JsonConvert.SerializeObject(jsonData))
            };

            var result = await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Masters]", parameters);
            return result!;
        }

        public async Task<dynamic> ToggleTeamStatusAsync(int teamId, long clientId, bool isActive)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);

            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 203),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TeamID", teamId),
                SqlStoredProcedure.InParam("@IsActive", isActive)
            };

            var result = await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Masters]", parameters);
            return result!;
        }
    }
}
