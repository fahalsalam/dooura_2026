using Dooura.API.Common.Extensions;
using Dooura.API.Common.Models;
using Dooura.Application.Branding.DTOs;
using Dooura.Application.Onboarding.DTOs;
using Dooura.Application.Onboarding.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    /// <summary>
    /// Company onboarding wizard for a newly created company. Its first admin
    /// (created by POST /admin/tenants) signs in and walks through:
    ///   1. company profile   (required)  PUT  /onboarding/company-profile
    ///   2. branding          (optional)  PUT  /onboarding/branding  or  POST /onboarding/branding/skip
    ///   3. finish                        POST /onboarding/complete
    /// GET /onboarding returns the step list, the next step and saved data, so the
    /// frontend can resume the wizard anywhere. ClientId comes from the JWT.
    ///
    /// Anyone in the company may read the status; only the Admin role may change it.
    /// </summary>
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/onboarding")]
    [Authorize]
    public class OnboardingController : ControllerBase
    {
        /// <summary>RoleId of the Admin role SP_OnboardTenant creates for every company.</summary>
        private const int AdminRoleId = 1;

        private readonly ITenantOnboardingService _onboarding;

        public OnboardingController(ITenantOnboardingService onboarding)
        {
            _onboarding = onboarding;
        }

        [HttpGet]
        public async Task<IActionResult> GetStatus(CancellationToken ct)
        {
            if (!TryGetClientId(out var clientId))
                return InvalidToken();

            try
            {
                return ToResponse(await _onboarding.GetStatusAsync(clientId, ct), "Onboarding status retrieved");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to load onboarding status");
            }
        }

        /// <summary>The saved company profile. Everyone in the company may read it: the portal formats money with it.</summary>
        [HttpGet("company-profile")]
        public async Task<IActionResult> GetCompanyProfile(CancellationToken ct)
        {
            if (!TryGetClientId(out var clientId))
                return InvalidToken();

            try
            {
                var outcome = await _onboarding.GetStatusAsync(clientId, ct);
                if (!outcome.Ok)
                    return ToResponse(outcome, string.Empty);

                var profile = outcome.Data!.CompanyProfile ?? new CompanyProfileRequest();
                profile.CompanyName ??= outcome.Data.CompanyName;
                return this.ApiSuccess(profile, "Company profile retrieved");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to load company profile");
            }
        }

        [HttpPut("company-profile")]
        public async Task<IActionResult> SaveCompanyProfile([FromBody] CompanyProfileRequest request, CancellationToken ct)
        {
            if (!TryGetClientId(out var clientId))
                return InvalidToken();
            if (!IsAdmin())
                return Forbidden();

            try
            {
                return ToResponse(await _onboarding.SaveCompanyProfileAsync(clientId, request, ct), "Company profile saved");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to save company profile");
            }
        }

        [HttpPut("branding")]
        public async Task<IActionResult> SaveBranding([FromBody] UpdateBrandingRequest request, CancellationToken ct)
        {
            if (!TryGetClientId(out var clientId))
                return InvalidToken();
            if (!IsAdmin())
                return Forbidden();

            try
            {
                return ToResponse(await _onboarding.SaveBrandingAsync(clientId, request, ct), "Branding saved");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to save branding");
            }
        }

        [HttpPost("branding/skip")]
        public async Task<IActionResult> SkipBranding(CancellationToken ct)
        {
            if (!TryGetClientId(out var clientId))
                return InvalidToken();
            if (!IsAdmin())
                return Forbidden();

            try
            {
                return ToResponse(await _onboarding.SkipBrandingAsync(clientId, ct), "Branding step skipped");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to skip branding");
            }
        }

        [HttpPost("complete")]
        public async Task<IActionResult> Complete(CancellationToken ct)
        {
            if (!TryGetClientId(out var clientId))
                return InvalidToken();
            if (!IsAdmin())
                return Forbidden();

            try
            {
                return ToResponse(await _onboarding.CompleteAsync(clientId, ct), "Onboarding completed");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to complete onboarding");
            }
        }

        /* ── helpers ───────────────────────────────────────────────────── */

        private IActionResult ToResponse(OnboardingOutcome outcome, string successMessage)
        {
            if (outcome.Ok)
                return this.ApiSuccess(outcome.Data, successMessage);

            var code = outcome.Status switch
            {
                "NOT_FOUND"  => StatusCodes.Status404NotFound,
                "NAME_TAKEN" => StatusCodes.Status409Conflict,
                _            => StatusCodes.Status400BadRequest,   // INVALID, INCOMPLETE
            };
            return this.ApiResult(ApiResponse.CreateError(outcome.Message ?? "Onboarding request failed", code));
        }

        private bool IsAdmin()
        {
            if (int.TryParse(User.FindFirst("RoleId")?.Value, out var roleId) && roleId == AdminRoleId)
                return true;
            return string.Equals(User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value, "Admin",
                StringComparison.OrdinalIgnoreCase);
        }

        private bool TryGetClientId(out long clientId)
        {
            clientId = 0;
            var claim = User.FindFirst("ClientId")?.Value;
            return !string.IsNullOrEmpty(claim) && long.TryParse(claim, out clientId) && clientId > 0;
        }

        private IActionResult InvalidToken() =>
            this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

        private IActionResult Forbidden() =>
            this.ApiResult(ApiResponse.CreateError("Only a company admin can change onboarding.", StatusCodes.Status403Forbidden));
    }
}
