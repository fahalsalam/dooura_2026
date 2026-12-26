using System.Data.SqlClient;
using Dooura.Application.Branding.DTOs;
using Dooura.Application.Branding.Interfaces;
using Dooura.Application.Common.Interfaces;
using Dooura.Infrastructure.Common.Data;
using Newtonsoft.Json;

namespace Dooura.Infrastructure.Branding.Services
{
    /// <summary>
    /// Per-tenant branding via [dbo].[SP_BrandingMaster] (Flag 100 = GET, 200 = UPSERT).
    /// Mirrors the plain-ADO pattern used by UserService — resolves the tenant
    /// connection string from ITenantService, then calls the SP with a JSON payload.
    /// </summary>
    public class BrandingService : IBrandingService
    {
        private readonly ITenantService _tenantService;

        public BrandingService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        public async Task<BrandingRow?> GetBrandingAsync(long clientId, CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 100),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@JsonData", null)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleAsync<BrandingRow>(
                connection, "[dbo].[SP_BrandingMaster]", parameters, cancellationToken);
        }

        public async Task<BrandingRow?> UpsertBrandingAsync(UpdateBrandingRequest request, long clientId, CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            // camelCase keys so the SP's JSON_VALUE('$.companyName') paths match.
            var json = JsonConvert.SerializeObject(new
            {
                companyName = string.IsNullOrWhiteSpace(request.CompanyName) ? null : request.CompanyName.Trim(),
                logoUrl = string.IsNullOrWhiteSpace(request.LogoUrl) ? null : request.LogoUrl.Trim(),
                primaryColor = SanitizeColor(request.PrimaryColor),
                accentColor = SanitizeColor(request.AccentColor),
                themeMode = string.IsNullOrWhiteSpace(request.ThemeMode) ? null : request.ThemeMode.Trim()
            });

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 200),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleAsync<BrandingRow>(
                connection, "[dbo].[SP_BrandingMaster]", parameters, cancellationToken);
        }

        /// <summary>Reject anything that isn't a plain colour token (guards CSS injection).</summary>
        private static string? SanitizeColor(string? raw)
        {
            if (string.IsNullOrWhiteSpace(raw)) return null;
            var trimmed = raw.Trim();
            if (trimmed.Length > 32) return null;
            if (trimmed.Contains(';') || trimmed.Contains('"') || trimmed.Contains('\'') ||
                trimmed.Contains('}') || trimmed.Contains('<') || trimmed.Contains('('))
                return null;
            return trimmed;
        }
    }
}
