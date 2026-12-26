using Dooura.Application.Branding.DTOs;
using Dooura.Application.Branding.Interfaces;
using Dooura.API.Common.Extensions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using System.Collections.Generic;

namespace Dooura.API.Controllers
{
    /// <summary>
    /// Per-tenant company branding (company name, logo URL, accent colour, theme).
    /// Backed by [dbo].[SP_BrandingMaster]. ClientId comes from the JWT.
    /// </summary>
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/branding")]
    [Authorize]
    public class BrandingController : ControllerBase
    {
        private readonly IBrandingService _brandingService;

        public BrandingController(IBrandingService brandingService)
        {
            _brandingService = brandingService;
        }

        [HttpGet]
        public async Task<IActionResult> GetBranding(CancellationToken cancellationToken)
        {
            try
            {
                if (!TryGetClientIdFromClaims(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var branding = await _brandingService.GetBrandingAsync(clientId, cancellationToken);
                return this.ApiSuccess(branding, "Branding retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Invalid tenant", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to load branding");
            }
        }

        [HttpPut]
        public async Task<IActionResult> UpdateBranding([FromBody] UpdateBrandingRequest request, CancellationToken cancellationToken)
        {
            try
            {
                if (!TryGetClientIdFromClaims(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _brandingService.UpsertBrandingAsync(request, clientId, cancellationToken);
                if (result == null)
                {
                    return this.ApiBadRequest("Save branding failed",
                        new List<string> { "No row returned from SP_BrandingMaster." });
                }

                return this.ApiSuccess(result, "Branding saved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Invalid tenant", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to save branding");
            }
        }

        private bool TryGetClientIdFromClaims(out long clientId)
        {
            clientId = 0;
            var clientIdClaim = User.FindFirst("ClientId")?.Value;
            return !string.IsNullOrEmpty(clientIdClaim) && long.TryParse(clientIdClaim, out clientId);
        }
    }
}
