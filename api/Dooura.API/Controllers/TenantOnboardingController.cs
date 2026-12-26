using System.Security.Cryptography;
using System.Text;
using Dooura.API.Common.Extensions;
using Dooura.API.Common.Models;
using Dooura.Application.Onboarding.Interfaces;
using Dooura.Application.Provisioning.DTOs;
using Dooura.Application.Provisioning.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    /// <summary>
    /// Back-office company management:
    ///   POST /admin/tenants            create a company (tenant row, default roles,
    ///                                  settings, branding, first admin user)
    ///   GET  /admin/tenants            every company with its onboarding status
    ///   GET  /admin/tenants/{clientId} one company's onboarding status
    /// The first admin then signs in at POST /auth/login and finishes the wizard
    /// under /onboarding.
    ///
    /// Not a user endpoint — there is no Dooura user yet when a company is created.
    /// It is gated by the <c>X-Setup-Key</c> header, which must match
    /// <c>Onboarding:SetupKey</c> in config. A blank SetupKey disables the endpoint.
    /// </summary>
    [ApiController]
    [ApiVersion("1.0")]
    [AllowAnonymous]
    [Route("api/v{version:apiVersion}/admin/tenants")]
    public class TenantOnboardingController : ControllerBase
    {
        private const int MinPortalPasswordLength = 8;

        private readonly ITenantProvisioningService _provisioning;
        private readonly ITenantOnboardingService _onboarding;
        private readonly IConfiguration _config;

        public TenantOnboardingController(
            ITenantProvisioningService provisioning,
            ITenantOnboardingService onboarding,
            IConfiguration config)
        {
            _provisioning = provisioning;
            _onboarding = onboarding;
            _config = config;
        }

        [HttpGet]
        public async Task<IActionResult> ListTenants(CancellationToken ct)
        {
            if (!SetupKeyValid())
                return this.ApiUnauthorized("Invalid setup key");

            try
            {
                var tenants = await _onboarding.ListTenantsAsync(ct);
                return this.ApiSuccess(tenants, "Tenants retrieved");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to list tenants");
            }
        }

        [HttpGet("{clientId:long}")]
        public async Task<IActionResult> GetTenant([FromRoute] long clientId, CancellationToken ct)
        {
            if (!SetupKeyValid())
                return this.ApiUnauthorized("Invalid setup key");

            try
            {
                var outcome = await _onboarding.GetStatusAsync(clientId, ct);
                return outcome.Ok
                    ? this.ApiSuccess(outcome.Data, "Tenant retrieved")
                    : this.ApiResult(ApiResponse.CreateError(outcome.Message ?? "Company not found.",
                        outcome.Status == "NOT_FOUND" ? StatusCodes.Status404NotFound : StatusCodes.Status400BadRequest));
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to load tenant");
            }
        }

        [HttpPost]
        public async Task<IActionResult> CreateTenant([FromBody] OnboardTenantRequest req, CancellationToken ct)
        {
            if (!SetupKeyValid())
                return this.ApiUnauthorized("Invalid setup key");

            var errors = new List<string>();
            if (string.IsNullOrWhiteSpace(req.CompanyName)) errors.Add("companyName is required.");
            if (string.IsNullOrWhiteSpace(req.AdminEmail) || !req.AdminEmail.Contains('@'))
                errors.Add("A valid adminEmail is required.");
            if (string.IsNullOrEmpty(req.AdminPassword) || req.AdminPassword.Length < MinPortalPasswordLength)
                errors.Add($"adminPassword must be at least {MinPortalPasswordLength} characters.");
            if (errors.Count > 0)
                return this.ApiBadRequest("Validation failed", errors);

            try
            {
                var res = await _provisioning.OnboardTenantAsync(req, ct);
                if (res is null)
                    return this.ApiBadRequest("Onboarding returned no result.");

                var data = new
                {
                    clientId    = res.ClientId,
                    adminUserId = res.AdminUserId,
                    tenantName  = res.TenantName,
                    adminEmail  = res.AdminEmail,
                    // The admin signs in and continues at GET /onboarding.
                    onboardingStatus = "not_started",
                    nextStep    = "companyProfile"
                };

                return res.Status switch
                {
                    "OK"          => this.ApiCreated(data, "Tenant created"),
                    "EXISTS"      => this.ApiBadRequest("Tenant already exists",
                                         new List<string> { res.Message ?? "A company with this name already exists." }),
                    "EMAIL_TAKEN" => this.ApiBadRequest("Validation failed",
                                         new List<string> { "adminEmail is already registered." }),
                    _             => this.ApiBadRequest("Onboarding failed",
                                         new List<string> { res.Message ?? "Unknown error." }),
                };
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create tenant");
            }
        }

        private bool SetupKeyValid()
        {
            var expected = _config["Onboarding:SetupKey"];
            var provided = Request.Headers["X-Setup-Key"].ToString();
            if (string.IsNullOrWhiteSpace(expected) || string.IsNullOrEmpty(provided))
                return false;

            return CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(provided));
        }
    }
}
