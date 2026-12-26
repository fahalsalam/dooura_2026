using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;
using Dooura.API.Common.Extensions;
using Dooura.Application.Reports.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    /// <summary>Employee-scoped dashboard data (uses the caller's own JWT UserId).</summary>
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/dashboard")]
    [Authorize]
    public class DashboardController : ControllerBase
    {
        private readonly IReportService _reportService;

        public DashboardController(IReportService reportService)
        {
            _reportService = reportService;
        }

        /// <summary>SP_EmployeeActivityFeed — the logged-in employee's recent task activity.</summary>
        [HttpGet("activity")]
        public async Task<IActionResult> GetActivity([FromQuery] int top = 15)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
                var effectiveUserId = TryGetUserId();
                if (effectiveUserId is null or <= 0)
                    return this.ApiBadRequest("Invalid token", new List<string> { "UserId not found in JWT token." });

                var result = await _reportService.GetEmployeeActivityAsync(clientId, effectiveUserId.Value, top);
                return this.ApiSuccess(result, "Activity retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            { return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message }); }
            catch (Exception ex) { return this.ApiException(ex, "Failed to retrieve activity"); }
        }

        /// <summary>SP_EmployeeWeeklyPerformance — the logged-in employee's per-day logged/attended/completed.</summary>
        [HttpGet("weekly-performance")]
        public async Task<IActionResult> GetWeeklyPerformance(
            [FromQuery] DateTime fromDate, [FromQuery] DateTime toDate)
        {
            try
            {
                if (fromDate == default || toDate == default)
                    return this.ApiBadRequest("Invalid request", new List<string> { "fromDate and toDate are required." });
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
                var effectiveUserId = TryGetUserId();
                if (effectiveUserId is null or <= 0)
                    return this.ApiBadRequest("Invalid token", new List<string> { "UserId not found in JWT token." });

                var result = await _reportService.GetEmployeeWeeklyPerformanceAsync(clientId, effectiveUserId.Value, fromDate, toDate);
                return this.ApiSuccess(result, "Weekly performance retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            { return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message }); }
            catch (Exception ex) { return this.ApiException(ex, "Failed to retrieve weekly performance"); }
        }

        private bool TryGetClientId(out long clientId)
        {
            clientId = 0;
            var claim = User.FindFirst("ClientId")?.Value;
            return !string.IsNullOrEmpty(claim) && long.TryParse(claim, out clientId);
        }

        private long? TryGetUserId()
        {
            var v = User.FindFirst("UserId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            return long.TryParse(v, out var id) ? id : null;
        }
    }
}
