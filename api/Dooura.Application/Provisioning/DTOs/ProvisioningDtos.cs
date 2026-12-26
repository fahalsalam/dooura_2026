namespace Dooura.Application.Provisioning.DTOs
{
    /// <summary>
    /// Body for POST /api/v1/admin/tenants — creates a new company (tenant) with its
    /// default roles, settings, branding and first admin user.
    /// </summary>
    public class OnboardTenantRequest
    {
        public string? CompanyName { get; set; }
        public string? CountryCode { get; set; }
        public int? LicensedSeats { get; set; }
        public string? AdminName { get; set; }
        public string? AdminEmail { get; set; }

        /// <summary>Portal password for the first admin (portal login).</summary>
        public string? AdminPassword { get; set; }
    }

    /// <summary>
    /// Raw single-row result of SP_OnboardTenant. Column names are mapped
    /// case-insensitively by SqlStoredProcedure.MapCurrentRowTo.
    /// Status ∈ { OK, EXISTS, EMAIL_TAKEN, ERROR }.
    /// </summary>
    public class OnboardTenantResult
    {
        public string Status { get; set; } = string.Empty;
        public string? Message { get; set; }
        public long? ClientId { get; set; }
        public int? AdminUserId { get; set; }
        public string? TenantName { get; set; }
        public string? AdminEmail { get; set; }
    }
}
