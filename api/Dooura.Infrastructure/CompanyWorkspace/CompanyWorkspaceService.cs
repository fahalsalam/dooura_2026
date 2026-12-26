using System.Data.SqlClient;
using System.Text.Json;
using Dooura.Application.CompanyWorkspace;
using Dooura.Core.Common.Options;
using Dooura.Infrastructure.Common.Data;
using Microsoft.Extensions.Options;

namespace Dooura.Infrastructure.CompanyWorkspace
{
    public class CompanyWorkspaceService : ICompanyWorkspaceService
    {
        private const string OverviewProcedure = "[dbo].[SP_CompanyOverview]";
        private readonly string _connectionString;

        public CompanyWorkspaceService(IOptions<MultiTenantOptions> tenantOptions)
            => _connectionString = tenantOptions.Value.DefaultConnectionString;

        public Task<List<CompanyTaskRow>> GetTasksAsync(long clientId, CancellationToken ct = default)
            => QueryAsync<CompanyTaskRow>("[dbo].[SP_CompanyTasks]", ct,
                SqlStoredProcedure.InParam("@JsonData", JsonSerializer.Serialize(new { clientId })));

        public Task<List<CompanyThroughputRow>> GetThroughputAsync(long clientId, string range, CancellationToken ct = default)
            => QueryAsync<CompanyThroughputRow>(OverviewProcedure, ct,
                SqlStoredProcedure.InParam("@Flag", 831), SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@Range", range));

        public Task<List<CompanyProjectRow>> GetProjectsAsync(long clientId, int limit, CancellationToken ct = default)
            => QueryAsync<CompanyProjectRow>(OverviewProcedure, ct,
                SqlStoredProcedure.InParam("@Flag", 833), SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectLimit", limit));

        private async Task<List<T>> QueryAsync<T>(string procedure, CancellationToken ct, params SqlParameter[] parameters) where T : class, new()
        {
            await using var conn = new SqlConnection(_connectionString);
            return await SqlStoredProcedure.ExecuteQueryListAsync<T>(conn, procedure, parameters, ct);
        }
    }
}
