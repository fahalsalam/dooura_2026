using Dooura.API.Common.Extensions;
using Dooura.Application.SiteMaster.DTOs;
using Dooura.Application.SiteMaster.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    /// <summary>
    /// Site master (Settings &gt; Sites) plus the project&lt;-&gt;site links used by the
    /// project form. All flags live in the standalone SP_Site — see Scripts/SP_Site.sql.
    /// Route/naming convention mirrors the Project Category endpoints.
    /// </summary>
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/")]
    [Authorize]
    public class SitesController : ControllerBase
    {
        private readonly ISiteService _siteService;

        public SitesController(ISiteService siteService)
        {
            _siteService = siteService;
        }

        // ---- Site master --------------------------------------------------------

        /// <summary>SP_Site flag 1 — list sites for the tenant. <c>isActive</c> omitted = all.</summary>
        [HttpGet("getSites")]
        public async Task<IActionResult> GetSites([FromQuery] bool? isActive)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var rows = await _siteService.GetSitesAsync(clientId, isActive);
                return this.ApiSuccess(rows, "Sites retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve sites");
            }
        }

        /// <summary>SP_Site flag 2 — create a site.</summary>
        [HttpPost("postSite")]
        public async Task<IActionResult> PostSite([FromBody] SiteUpsertRequest request)
        {
            try
            {
                if (request is null || string.IsNullOrWhiteSpace(request.SiteName))
                    return this.ApiBadRequest("Validation failed", new List<string> { "siteName is required." });

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var result = await _siteService.CreateSiteAsync(request, clientId);
                return this.ApiCreated((object?)result, "Site created successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create site");
            }
        }

        /// <summary>SP_Site flag 3 — update a site by id.</summary>
        [HttpPut("putSite/{siteId:int}")]
        public async Task<IActionResult> PutSite([FromRoute] int siteId, [FromBody] SiteUpsertRequest request)
        {
            try
            {
                if (request is null)
                    return this.ApiBadRequest("Request body is required.", new List<string> { "Body cannot be null." });

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var result = await _siteService.UpdateSiteAsync(siteId, request, clientId);
                return this.ApiSuccess((object?)result, "Site updated successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update site");
            }
        }

        /// <summary>SP_Site flag 4 — soft-delete a site by id. Existing project links are kept.</summary>
        [HttpDelete("deleteSite/{siteId:int}")]
        public async Task<IActionResult> DeleteSite([FromRoute] int siteId, [FromQuery] bool? isActive)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var result = await _siteService.DeleteSiteAsync(siteId, clientId, isActive);
                return this.ApiSuccess((object?)result, "Site deleted successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to delete site");
            }
        }

        // ---- Project <-> site links ---------------------------------------------

        /// <summary>SP_Site flag 10 — the sites linked to one project.</summary>
        [HttpGet("getProjectSites")]
        public async Task<IActionResult> GetProjectSites([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                    return this.ApiBadRequest("Validation failed", new List<string> { "projectId is required." });

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var rows = await _siteService.GetProjectSitesAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Project sites retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project sites");
            }
        }

        /// <summary>
        /// SP_Site flag 11 — REPLACE a project's site list. Send the full set; an empty
        /// array unlinks every site. All-or-nothing: an unknown site id fails the call.
        /// </summary>
        [HttpPut("putProjectSites")]
        public async Task<IActionResult> PutProjectSites([FromBody] ProjectSitesUpsertRequest request)
        {
            try
            {
                if (request is null || request.ProjectId <= 0)
                    return this.ApiBadRequest("Validation failed", new List<string> { "projectId is required." });

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var result = await _siteService.SetProjectSitesAsync(request, clientId);
                return this.ApiSuccess((object?)result, "Project sites updated successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update project sites");
            }
        }

        // ---- Site <-> employee links (site crew) --------------------------------

        /// <summary>SP_Site flag 20 — the employees mapped to one site.</summary>
        [HttpGet("getSiteEmployees")]
        public async Task<IActionResult> GetSiteEmployees([FromQuery] int siteId)
        {
            try
            {
                if (siteId <= 0)
                    return this.ApiBadRequest("Validation failed", new List<string> { "siteId is required." });

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var rows = await _siteService.GetSiteEmployeesAsync(clientId, siteId);
                return this.ApiSuccess(rows, "Site employees retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve site employees");
            }
        }

        /// <summary>
        /// SP_Site flag 21 — bulk-REPLACE a site's crew. Send every employee who should be
        /// on the site; an empty array clears it. All-or-nothing: an unknown user id fails
        /// the call rather than silently dropping that person.
        /// </summary>
        [HttpPut("putSiteEmployees")]
        public async Task<IActionResult> PutSiteEmployees([FromBody] SiteEmployeesUpsertRequest request)
        {
            try
            {
                if (request is null || request.SiteId <= 0)
                    return this.ApiBadRequest("Validation failed", new List<string> { "siteId is required." });

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var result = await _siteService.SetSiteEmployeesAsync(request, clientId);
                return this.ApiSuccess((object?)result, "Site employees updated successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update site employees");
            }
        }

        private bool TryGetClientId(out long clientId)
        {
            clientId = 0;
            var claim = User.FindFirst("ClientId")?.Value;
            return !string.IsNullOrEmpty(claim) && long.TryParse(claim, out clientId);
        }
    }
}
