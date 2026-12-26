using Dooura.API.Common.Extensions;
using Dooura.Application.Analytics.DTOs;
using Dooura.Application.Analytics.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/analytics")]
    [Authorize]
    public class AnalyticsController : ControllerBase
    {
        private readonly IAnalyticsService _analyticsService;

        public AnalyticsController(IAnalyticsService analyticsService)
        {
            _analyticsService = analyticsService;
        }

        /// <summary>
        /// Get realtime activity for a specific device
        /// </summary>
        /// <param name="request">Request containing SystemID and MinutesBack (default: 15 minutes)</param>
        /// <returns>Device realtime activity data including current application, recent activity, session summary, top applications, and system metrics</returns>
        [HttpPost("device/realtime-activity")]
        public async Task<IActionResult> GetDeviceRealtimeActivity([FromBody] GetDeviceRealtimeActivityRequest request)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(request.SystemID))
                {
                    return this.ApiBadRequest("Invalid request", new List<string> { "SystemID is required" });
                }

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var result = await _analyticsService.GetDeviceRealtimeActivityAsync(request, clientId);
                
                if (result == null)
                {
                    return this.ApiNotFound("No activity data found for the specified device in your company");
                }

                return this.ApiSuccess(result, "Device realtime activity retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve device realtime activity");
            }
        }

        /// <summary>
        /// Get realtime activity for a specific device (GET version with query parameters)
        /// </summary>
        /// <param name="systemID">System ID of the device</param>
        /// <param name="minutesBack">Number of minutes to look back (default: 15)</param>
        /// <returns>Device realtime activity data</returns>
        [HttpGet("device/realtime-activity")]
        public async Task<IActionResult> GetDeviceRealtimeActivityGet(
            [FromQuery] string systemID,
            [FromQuery] int minutesBack = 15)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(systemID))
                {
                    return this.ApiBadRequest("Invalid request", new List<string> { "systemID query parameter is required" });
                }

                var request = new GetDeviceRealtimeActivityRequest
                {
                    SystemID = systemID,
                    MinutesBack = minutesBack
                };

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var result = await _analyticsService.GetDeviceRealtimeActivityAsync(request, clientId);
                
                if (result == null)
                {
                    return this.ApiNotFound("No activity data found for the specified device in your company");
                }

                return this.ApiSuccess(result, "Device realtime activity retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve device realtime activity");
            }
        }

        private bool TryGetClientId(out long clientId)
        {
            clientId = 0;
            var claim = User.FindFirst("ClientId")?.Value;
            return !string.IsNullOrEmpty(claim) && long.TryParse(claim, out clientId) && clientId > 0;
        }
    }
}
