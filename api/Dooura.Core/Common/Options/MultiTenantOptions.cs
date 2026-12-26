namespace Dooura.Core.Common.Options
{
    /// <summary>
    /// Tenancy settings for Dooura.
    ///
    /// Tenants are NOT configured here. A company is created through
    /// POST /api/v1/admin/tenants, which creates the workspace row in
    /// dbo.mtbl_Tenants. The database is therefore the only register of who exists.
    ///
    /// Every tenant shares one database (db_Dooura) and is separated by
    /// ClientID, so there is exactly ONE connection string — this one.
    ///
    /// Removed on 2026-08-30 (they were misleading and actively dangerous):
    ///   Tenants             a hardcoded tenant list that was consulted BEFORE the
    ///                       database, so a stale entry silently overrode the real
    ///                       workspace. A leftover "acme" sample pinned ClientId
    ///                       1002 — the exact id the next onboarded customer would
    ///                       have been given — to a database that does not exist.
    ///   EnableDynamicTenants  the "dynamic" path was the only real one.
    ///   TenantHeaderName /  let a caller assert their own tenant via X-Tenant-Id
    ///   TenantQueryParam    or ?tenantId=. Tenancy now comes from the signed
    ///                       token only.
    /// </summary>
    public class MultiTenantOptions
    {
        /// <summary>
        /// The Dooura database. Falls back to ConnectionStrings:DefaultConnection
        /// when unset (see AddDoouraApplicationServices), so the connection string
        /// is written in exactly one place per environment.
        /// </summary>
        public string DefaultConnectionString { get; set; } = string.Empty;
    }
}
