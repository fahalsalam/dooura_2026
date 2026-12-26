using System.Data.SqlClient;
using Dooura.Application.Common.Interfaces;
using Dooura.Core.Common.MultiTenant;
using Dooura.Core.Common.Options;
using Microsoft.Extensions.Options;

namespace Dooura.Infrastructure.Common.Services
{
    /// <summary>
    /// Resolves the tenant (ClientID) for the current request.
    ///
    /// All tenants live in ONE database, separated by ClientID, so the connection
    /// string is always the configured default — there is nothing per-tenant to
    /// look up. Only the display name comes from dbo.mtbl_Tenants, and only for
    /// the X-Tenant-Name debug header.
    ///
    /// What this replaced, and why:
    ///   * A hardcoded appsettings tenant list was checked BEFORE the database, so
    ///     a stale config entry silently beat the real workspace row. The shipped
    ///     sample entry claimed ClientId 1002 — which is exactly the id
    ///     SP_OnboardTenant would hand the next customer (MAX(ClientID)+1, current
    ///     max 1001) — and pointed it at "Server=local;Database=DoouraDB_Tenant1002",
    ///     a database that does not exist.
    ///   * The database fallback never worked at all: it called SP_TenantManagement
    ///     flag 300 and read an @TenantData OUTPUT parameter that the procedure
    ///     never assigns (the flag does a plain SELECT). It always came back empty,
    ///     and the catch-all swallowed the failure into TenantContext.Empty — an
    ///     EMPTY connection string handed to every service that uses it.
    ///     Net effect: tenant 1001 worked ONLY because of the config entry, and any
    ///     newly onboarded tenant would have failed with confusing connection
    ///     errors on dashboards and branding while login appeared to succeed.
    /// </summary>
    public class TenantService : ITenantService
    {
        private readonly string _connectionString;
        private ITenantContext? _currentTenant;
        private readonly SemaphoreSlim _semaphore = new(1, 1);

        public TenantService(IOptions<MultiTenantOptions> options)
        {
            _connectionString = options.Value.DefaultConnectionString;
        }

        public async Task<ITenantContext> GetTenantContextAsync(long clientId)
        {
            if (clientId <= 0) return TenantContext.Empty;

            var name = await LookupTenantNameAsync(clientId);
            return new TenantContext(clientId, name ?? string.Empty, _connectionString);
        }

        public async Task<ITenantContext> GetTenantContextAsync(string tenantIdentifier)
        {
            if (long.TryParse(tenantIdentifier, out long clientId))
                return await GetTenantContextAsync(clientId);

            var id = await LookupClientIdByNameAsync(tenantIdentifier);
            return id is null
                ? TenantContext.Empty
                : new TenantContext(id.Value, tenantIdentifier, _connectionString);
        }

        public async Task<ITenantContext> GetCurrentTenantContextAsync()
        {
            await _semaphore.WaitAsync();
            try
            {
                return _currentTenant ?? TenantContext.Empty;
            }
            finally
            {
                _semaphore.Release();
            }
        }

        public void SetCurrentTenant(ITenantContext tenantContext)
        {
            _semaphore.Wait();
            try
            {
                _currentTenant = tenantContext;
            }
            finally
            {
                _semaphore.Release();
            }
        }

        /* ── lookups ───────────────────────────────────────────────────────
           Straight queries rather than SP_TenantManagement: that procedure
           returns its rows as a result set but the caller was reading an OUTPUT
           parameter it never sets, so it could only ever return nothing.
           Cosmetic only — a miss costs the debug header, not the request. */

        private async Task<string?> LookupTenantNameAsync(long clientId)
        {
            try
            {
                await using var connection = new SqlConnection(_connectionString);
                await connection.OpenAsync();
                await using var cmd = new SqlCommand(
                    "SELECT TenantName FROM dbo.mtbl_Tenants WHERE ClientID = @id AND IsActive = 1",
                    connection);
                cmd.Parameters.AddWithValue("@id", clientId);
                return await cmd.ExecuteScalarAsync() as string;
            }
            catch
            {
                return null;
            }
        }

        private async Task<long?> LookupClientIdByNameAsync(string tenantName)
        {
            try
            {
                await using var connection = new SqlConnection(_connectionString);
                await connection.OpenAsync();
                await using var cmd = new SqlCommand(
                    "SELECT ClientID FROM dbo.mtbl_Tenants WHERE TenantName = @name AND IsActive = 1",
                    connection);
                cmd.Parameters.AddWithValue("@name", tenantName);
                var scalar = await cmd.ExecuteScalarAsync();
                return scalar is null || scalar == DBNull.Value ? null : Convert.ToInt64(scalar);
            }
            catch
            {
                return null;
            }
        }
    }
}
