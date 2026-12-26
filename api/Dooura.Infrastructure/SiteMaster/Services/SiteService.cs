using System.Data.SqlClient;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.SiteMaster.DTOs;
using Dooura.Application.SiteMaster.Interfaces;
using Dooura.Infrastructure.Common.Data;
using Newtonsoft.Json;
using Newtonsoft.Json.Serialization;

namespace Dooura.Infrastructure.SiteMaster.Services
{
    /// <summary>
    /// Site master + project&lt;-&gt;site links over the standalone <c>SP_Site</c>.
    /// Structure mirrors ProjectService's Project Category section exactly.
    /// </summary>
    public class SiteService : ISiteService
    {
        /// <summary>
        /// NullValueHandling.Ignore is load-bearing: a null optional field is DROPPED from
        /// the JSON, and SP_Site treats an absent key as "leave the column alone". An empty
        /// string is still serialized, and the SP clears the column. See SiteUpsertRequest.
        /// </summary>
        private static readonly JsonSerializerSettings SpJsonSettings = new()
        {
            ContractResolver = new CamelCasePropertyNamesContractResolver(),
            NullValueHandling = NullValueHandling.Ignore
        };

        private readonly ITenantService _tenantService;

        public SiteService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        public async Task<List<dynamic>> GetSitesAsync(long clientId, bool? isActive)
        {
            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 1),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@IsActive", (object?)isActive ?? DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_Site]", parameters);
        }

        public async Task<dynamic?> CreateSiteAsync(SiteUpsertRequest request, long clientId)
        {
            var json = JsonConvert.SerializeObject(new
            {
                siteName = request.SiteName,
                siteCode = request.SiteCode,
                address = request.Address,
                city = request.City,
                contactPerson = request.ContactPerson,
                contactPhone = request.ContactPhone,
                siteDetailsJson = request.SiteDetailsJson,
                isActive = request.IsActive
            }, SpJsonSettings);

            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 2),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Site]", parameters);
        }

        public async Task<dynamic?> UpdateSiteAsync(int siteId, SiteUpsertRequest request, long clientId)
        {
            var json = JsonConvert.SerializeObject(new
            {
                siteId,
                siteName = request.SiteName,
                siteCode = request.SiteCode,
                address = request.Address,
                city = request.City,
                contactPerson = request.ContactPerson,
                contactPhone = request.ContactPhone,
                siteDetailsJson = request.SiteDetailsJson,
                isActive = request.IsActive
            }, SpJsonSettings);

            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 3),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Site]", parameters);
        }

        public async Task<dynamic?> DeleteSiteAsync(int siteId, long clientId, bool? isActive)
        {
            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 4),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@SiteId", siteId),
                SqlStoredProcedure.InParam("@IsActive", (object?)isActive ?? DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Site]", parameters);
        }

        public async Task<List<dynamic>> GetProjectSitesAsync(long clientId, int projectId)
        {
            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 10),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectId", projectId)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_Site]", parameters);
        }

        public async Task<dynamic?> SetProjectSitesAsync(ProjectSitesUpsertRequest request, long clientId)
        {
            var json = JsonConvert.SerializeObject(new
            {
                siteIds = request.SiteIds ?? new List<int>()
            }, SpJsonSettings);

            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 11),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectId", request.ProjectId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Site]", parameters);
        }

        public async Task<List<dynamic>> GetSiteEmployeesAsync(long clientId, int siteId)
        {
            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 20),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@SiteId", siteId)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_Site]", parameters);
        }

        public async Task<dynamic?> SetSiteEmployeesAsync(SiteEmployeesUpsertRequest request, long clientId)
        {
            var json = JsonConvert.SerializeObject(new
            {
                userIds = request.UserIds ?? new List<int>()
            }, SpJsonSettings);

            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 21),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@SiteId", request.SiteId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Site]", parameters);
        }

        /// <summary>
        /// Resolves the tenant's connection string and returns an UNOPENED connection —
        /// the SqlStoredProcedure.* helpers open it themselves, and handing them an
        /// already-open one throws "The connection was not closed".
        /// </summary>
        private async Task<SqlConnection> OpenForTenantAsync(long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            return new SqlConnection(tenantContext.ConnectionString);
        }
    }
}
