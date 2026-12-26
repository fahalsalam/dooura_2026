using Dooura.Application.Provisioning.DTOs;

namespace Dooura.Application.Provisioning.Interfaces
{
    /// <summary>
    /// Tenant onboarding: creates a fully isolated Dooura workspace (company +
    /// default roles + settings + first admin user). Backed by SP_OnboardTenant.
    /// </summary>
    public interface ITenantProvisioningService
    {
        /// <summary>
        /// Create a new Dooura workspace. Re-submitting an existing company name
        /// returns status EXISTS instead of creating a duplicate.
        /// </summary>
        Task<OnboardTenantResult?> OnboardTenantAsync(
            OnboardTenantRequest request,
            CancellationToken cancellationToken = default);
    }
}
