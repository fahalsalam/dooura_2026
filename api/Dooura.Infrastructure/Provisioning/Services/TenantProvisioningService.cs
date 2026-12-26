using System.Data.SqlClient;
using System.Text.Json;
using Dooura.Application.Provisioning.DTOs;
using Dooura.Application.Provisioning.Interfaces;
using Dooura.Core.Common.Options;
using Dooura.Infrastructure.Common.Data;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Logging;

namespace Dooura.Infrastructure.Provisioning.Services
{
    /// <summary>
    /// Runs the SP_OnboardTenant orchestrator to stand up a new isolated Dooura
    /// workspace. Single-database (db_Dooura), isolated by ClientID.
    /// </summary>
    public class TenantProvisioningService : ITenantProvisioningService
    {
        private readonly string _connectionString;
        private readonly ILogger<TenantProvisioningService> _logger;

        public TenantProvisioningService(
            IOptions<MultiTenantOptions> tenantOptions,
            ILogger<TenantProvisioningService> logger)
        {
            _connectionString = tenantOptions.Value.DefaultConnectionString;
            _logger = logger;
        }

        public async Task<OnboardTenantResult?> OnboardTenantAsync(
            OnboardTenantRequest request, CancellationToken ct = default)
        {
            // Shape matches SP_OnboardTenant's JSON contract.
            var json = JsonSerializer.Serialize(new
            {
                companyName   = request.CompanyName?.Trim(),
                countryCode   = request.CountryCode?.Trim(),
                adminName     = request.AdminName?.Trim(),
                adminEmail    = request.AdminEmail?.Trim(),
                adminPassword = request.AdminPassword,
                licensedSeats = request.LicensedSeats
            });

            await using var connection = new SqlConnection(_connectionString);
            var parameters = new[] { SqlStoredProcedure.InParam("@JsonData", json) };

            var result = await SqlStoredProcedure.ExecuteQuerySingleAsync<OnboardTenantResult>(
                connection, "[dbo].[SP_OnboardTenant]", parameters, ct);

            if (result != null)
                _logger.LogInformation(
                    "SP_OnboardTenant company={Company} -> status={Status} clientId={ClientId}",
                    request.CompanyName, result.Status, result.ClientId);

            return result;
        }
    }
}
