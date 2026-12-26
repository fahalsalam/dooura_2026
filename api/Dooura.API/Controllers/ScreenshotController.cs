using Dooura.Application.Common.Models;
using Dooura.Application.Files.Interfaces;
using Dooura.Application.TimeDesk.DTOs;
using Dooura.Application.TimeDesk.Interfaces;
using Dooura.Application.Common.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;

namespace Dooura.API.Controllers
{
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/screenshots")]
    [Authorize]
    public class ScreenshotController : ControllerBase
    {
        private readonly IScreenshotService _screenshotService;
        private readonly ITenantService _tenantService;
        private readonly IFileService _fileService;

        public ScreenshotController(
            IScreenshotService screenshotService,
            ITenantService tenantService,
            IFileService fileService)
        {
            _screenshotService = screenshotService;
            _tenantService = tenantService;
            _fileService = fileService;
        }

        /// <summary>
        /// Upload a screenshot and save log (Flag = 1)
        /// </summary>
        [HttpPost("upload")]
        [RequestSizeLimit(20_000_000)] // 20 MB gateway ceiling; the Screenshot scope cap is tighter
        public async Task<IActionResult> UploadScreenshot(
            [FromForm] UploadScreenshotRequest request, CancellationToken ct)
        {
            try
            {
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return BadRequest("Invalid token: ClientId not found in JWT token or invalid format.");
                }
                if (request.File == null || request.File.Length == 0)
                    return BadRequest("No file uploaded.");

                // Storage goes through IFileService like every other upload, so the
                // configured provider (R2 or local disk) is used and the size/MIME policy
                // for FileScope.Screenshot applies.
                //
                // The screenshot LOG is untouched: it still records the returned URL in
                // mtbl_ScreenshotLogs, so rows written by the previous storage provider
                // keep resolving and the read endpoints below need no change.
                await using var stream = request.File.OpenReadStream();
                var stored = await _fileService.UploadAsync(
                    stream,
                    request.File.FileName,
                    request.File.ContentType,
                    request.File.Length,
                    FileScope.Screenshot,
                    entityId: request.UserId,
                    clientId: clientId,
                    uploadedByUserId: request.UserId,
                    ct);

                var result = await _screenshotService.UploadScreenshotAsync(
                    request, clientId, stored.ReadUrl, stored.SizeBytes);
                if (result == null)
                    return BadRequest("Failed to save screenshot log.");
                return Created(string.Empty, result);
            }
            catch (InvalidOperationException ex)
            {
                // Policy rejection (too large / not an image) or storage misconfigured
                // — the caller's problem, not a server fault.
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, ex.Message);
            }
        }

        /// <summary>
        /// Get all screenshots for a user (Flag = 2)
        /// </summary>
        [HttpGet("user/{userId}")]
        public async Task<IActionResult> GetScreenshotsByUser(long userId, [FromQuery] int pageNumber = 1,
            [FromQuery] int pageSize = 10, [FromQuery] string? fromDate = null, [FromQuery] string? toDate = null)
        {
            try
            {
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return BadRequest("Invalid token: ClientId not found in JWT token or invalid format.");
                }
                DateTime? from = null;
                DateTime? to = null;
                if (!string.IsNullOrEmpty(fromDate))
                {
                    if (!DateTime.TryParse(fromDate, out var parsedFrom))
                        return BadRequest("Invalid fromDate format. Use ISO 8601 format (e.g. yyyy-MM-dd).");
                    from = parsedFrom;
                }
                if (!string.IsNullOrEmpty(toDate))
                {
                    if (!DateTime.TryParse(toDate, out var parsedTo))
                        return BadRequest("Invalid toDate format. Use ISO 8601 format (e.g. yyyy-MM-dd).");
                    to = parsedTo;
                }
                if (from.HasValue && to.HasValue && from > to)
                    return BadRequest("fromDate must be before or equal to toDate.");
                var result = await _screenshotService.GetScreenshotsByUserAsync(userId, clientId, pageNumber, pageSize, from, to);
                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"An error occurred while retrieving screenshots: {ex.Message}");
            }
        }
    }
}
