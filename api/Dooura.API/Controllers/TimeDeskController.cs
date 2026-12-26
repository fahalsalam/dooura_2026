using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Dooura.API.Common.Extensions;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.TimeDesk.DTOs;
using Dooura.Application.TimeDesk.Interfaces;

namespace Dooura.API.Controllers
{
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/timedesk")]
    [Authorize]
    public class TimeDeskController : ControllerBase
    {
        private readonly ITimeDeskService _timeDeskService;
        private readonly ITenantService _tenantService;
        private readonly ITimeEntryService _timeEntryService;

        public TimeDeskController(ITimeDeskService timeDeskService, ITenantService tenantService, ITimeEntryService timeEntryService)
        {
            _timeDeskService = timeDeskService;
            _tenantService = tenantService;
            _timeEntryService = timeEntryService;
        }

        /// <summary>
        /// Start a new work session (Flag = 1)
        /// </summary>
        [HttpPost("start")]
        public async Task<IActionResult> StartSession([FromBody] StartWorkSessionRequest request)
        {
            try
            {
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token or invalid format." });
                }
                var result = await _timeDeskService.StartSessionAsync(request, clientId);
                if (result == null)
                    return this.ApiBadRequest("Could not start session");
                return this.ApiCreated(result, "Work session started");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to start work session");
            }
        }

        /// <summary>
        /// End a work session (Flag = 2)
        /// </summary>
        [HttpPost("end")]
        public async Task<IActionResult> EndSession([FromBody] EndWorkSessionRequest request)
        {
            try
            {
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token or invalid format." });
                }
                var result = await _timeDeskService.EndSessionAsync(request, clientId);
                if (result == null)
                    return this.ApiBadRequest("Could not end session");
                return this.ApiSuccess(result, "Work session ended");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to end work session");
            }
        }

        /// <summary>
        /// Get current active work session (Flag = 3)
        /// </summary>
        [HttpGet("current")]
        public async Task<IActionResult> GetCurrentSession([FromQuery] long userId, [FromQuery] long? sessionId = null)
        {
            try
            {
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token or invalid format." });
                }
                // If sessionId is provided, use it to get the session, otherwise use userId
                WorkSessionResponse? result;
                if (sessionId.HasValue)
                {
                    result = await _timeDeskService.GetCurrentSessionAsyncBySessionId(sessionId.Value, clientId); // Overload for sessionId
                }
                else
                {
                    return this.ApiBadRequest("Invalid request", new List<string> { "sessionId is required. Use timedesk/mine for the signed-in employee's session." });
                }
                if (result == null)
                    return this.ApiNotFound("No active session found");
                return this.ApiSuccess(result, "Current work session");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to get current work session");
            }
        }

        /// <summary>
        /// The signed-in employee's open work session, one row per break. Empty when not checked in.
        /// </summary>
        [HttpGet("mine")]
        public async Task<IActionResult> GetMySession()
        {
            try
            {
                var userIdClaim = User.FindFirst("UserId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                if (!long.TryParse(User.FindFirst("ClientId")?.Value, out var clientId) || !long.TryParse(userIdClaim, out var userId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId or UserId not found in JWT token." });

                var rows = await _timeDeskService.GetMySessionAsync(clientId, userId);
                return this.ApiSuccess(rows, "Current work session");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to get current work session");
            }
        }

        #region Time Entry

        /// <summary>
        /// Start a break or lunch time entry (Flag = 1)
        /// </summary>
        [HttpPost("entry/start")]
        public async Task<IActionResult> StartTimeEntry([FromBody] StartTimeEntryRequest request)
        {
            try
            {
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token or invalid format." });
                }
                var result = await _timeEntryService.StartTimeEntryAsync(request, clientId);
                if (result == null)
                    return this.ApiBadRequest("Could not start time entry");
                return this.ApiCreated(result, "Time entry started");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to start time entry");
            }
        }

        /// <summary>
        /// End a break or lunch time entry (Flag = 2)
        /// </summary>
        [HttpPost("entry/end")]
        public async Task<IActionResult> EndTimeEntry([FromBody] EndTimeEntryRequest request)
        {
            try
            {
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token or invalid format." });
                }
                var result = await _timeEntryService.EndTimeEntryAsync(request, clientId);
                if (result == null)
                    return this.ApiBadRequest("Could not end time entry");
                return this.ApiSuccess(result, "Time entry ended");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to end time entry");
            }
        }

        #endregion
    }
}
