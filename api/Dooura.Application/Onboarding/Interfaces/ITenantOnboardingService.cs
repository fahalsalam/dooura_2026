using Dooura.Application.Branding.DTOs;
using Dooura.Application.Onboarding.DTOs;

namespace Dooura.Application.Onboarding.Interfaces
{
    /// <summary>
    /// The onboarding wizard a new company's admin completes after the company is
    /// created: company profile → branding (optional) → complete.
    /// Backed by SP_TenantOnboarding; state lives in mtbl_Tenants.Settings.
    /// </summary>
    public interface ITenantOnboardingService
    {
        Task<OnboardingOutcome> GetStatusAsync(long clientId, CancellationToken ct = default);

        Task<OnboardingOutcome> SaveCompanyProfileAsync(long clientId, CompanyProfileRequest request, CancellationToken ct = default);

        /// <summary>Saves branding through the branding feature, then marks the step done.</summary>
        Task<OnboardingOutcome> SaveBrandingAsync(long clientId, UpdateBrandingRequest request, CancellationToken ct = default);

        Task<OnboardingOutcome> SkipBrandingAsync(long clientId, CancellationToken ct = default);

        Task<OnboardingOutcome> CompleteAsync(long clientId, CancellationToken ct = default);

        /// <summary>Every company with its onboarding status (admin back office).</summary>
        Task<List<OnboardingStatusDto>> ListTenantsAsync(CancellationToken ct = default);
    }
}
