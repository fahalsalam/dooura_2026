using Dooura.API.Common.Extensions;
using Dooura.Application.Common.Models;
using Dooura.Application.Files.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    /// <summary>
    /// Generic file upload/list/delete. Every upload surface in the app goes
    /// through here rather than talking to storage directly, so the per-scope
    /// size + MIME policy is enforced in exactly one place.
    ///
    /// The bytes are streamed straight to the storage provider — never buffered
    /// into memory — and the storage credential never reaches the browser.
    /// </summary>
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/")]
    [Authorize]
    public class FilesController : ControllerBase
    {
        private readonly IFileService _fileService;

        public FilesController(IFileService fileService)
        {
            _fileService = fileService;
        }

        /// <summary>
        /// Upload one file under a scope, optionally linked to an owning entity
        /// (projectId, taskId, …). 30 MB is the gateway ceiling; the per-scope
        /// cap in FileScopePolicies is tighter and is what actually applies.
        /// </summary>
        [HttpPost("postFile")]
        [RequestSizeLimit(30 * 1024 * 1024)]
        public async Task<IActionResult> PostFile(
            [FromForm] IFormFile file,
            [FromForm] FileScope scope,
            [FromForm] long? entityId,
            CancellationToken ct)
        {
            try
            {
                if (file is null || file.Length == 0)
                    return this.ApiBadRequest("Validation failed", new List<string> { "No file uploaded." });

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                await using var stream = file.OpenReadStream();
                var dto = await _fileService.UploadAsync(
                    stream, file.FileName, file.ContentType, file.Length,
                    scope, entityId, clientId, GetUserId(), ct);

                return this.ApiCreated((object?)dto, "File uploaded successfully");
            }
            catch (InvalidOperationException ex)
            {
                // Policy violations (too large / wrong type / storage misconfigured)
                // are the caller's problem, not a server fault.
                return this.ApiBadRequest("Upload rejected", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to upload file");
            }
        }

        /// <summary>Files for one scope, optionally narrowed to one owning entity.</summary>
        [HttpGet("getFiles")]
        public async Task<IActionResult> GetFiles(
            [FromQuery] FileScope scope, [FromQuery] long? entityId, CancellationToken ct)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var rows = await _fileService.ListAsync(clientId, scope, entityId, ct);
                return this.ApiSuccess(rows, "Files retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve files");
            }
        }

        /// <summary>One file's metadata + a ready-to-use read URL.</summary>
        [HttpGet("getFile/{fileId:long}")]
        public async Task<IActionResult> GetFile([FromRoute] long fileId, CancellationToken ct)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var dto = await _fileService.GetAsync(clientId, fileId, ct);
                if (dto is null)
                    return this.ApiBadRequest("Not found", new List<string> { "File not found." });

                return this.ApiSuccess((object?)dto, "File retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve file");
            }
        }

        /// <summary>Remove a file: blob delete is best-effort, the row is soft-deleted.</summary>
        [HttpDelete("deleteFile/{fileId:long}")]
        public async Task<IActionResult> DeleteFile([FromRoute] long fileId, CancellationToken ct)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                await _fileService.DeleteAsync(clientId, fileId, ct);
                return this.ApiSuccess((object?)new { fileId }, "File deleted successfully");
            }
            catch (InvalidOperationException ex)
            {
                return this.ApiBadRequest("Delete rejected", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to delete file");
            }
        }

        private bool TryGetClientId(out long clientId)
        {
            clientId = 0;
            var claim = User.FindFirst("ClientId")?.Value;
            return !string.IsNullOrEmpty(claim) && long.TryParse(claim, out clientId);
        }

        private long? GetUserId()
        {
            var claim = User.FindFirst("UserId")?.Value;
            return long.TryParse(claim, out var id) ? id : null;
        }
    }
}
