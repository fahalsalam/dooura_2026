using System.Text.Json;
using Dooura.API.Common.Security;
using Dooura.Application.AgentGateway.DTOs;
using Dooura.Application.AgentGateway.Interfaces;
using Dooura.Application.Common.Models;
using Dooura.Application.Common.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    /// <summary>
    /// Endpoints the monitoring agent talks to. Routes match the agent's existing
    /// contract exactly (unversioned), so no agent change is needed to point it here:
    ///   POST /api/sync/{table}                      push a {table, rows[]} batch
    ///   GET  /api/agent-self/active-task            the user's running task
    ///   GET  /api/agent-self/commands/pending       (none for now)
    ///   POST /api/agent-self/commands/{id}/ack      ack a command
    ///   GET  /api/agent-self/app-icons/known        programs that already have an icon
    ///   POST /api/agent-self/app-icon               upload one program's icon (PNG)
    /// All are gated by the tenant agent key (see <see cref="AgentKeyAuthAttribute"/>).
    /// </summary>
    [ApiController]
    [AgentKeyAuth]
    public sealed class AgentController : ControllerBase
    {
        private readonly IAgentGatewayService _svc;
        private readonly IPrivateFileStore _files;
        public AgentController(IAgentGatewayService svc, IPrivateFileStore files)
        {
            _svc = svc;
            _files = files;
        }

        private long ClientId =>
            HttpContext.Items.TryGetValue(AgentKeyAuthAttribute.ClientIdItem, out var v) && v is long id ? id : 0L;

        [HttpPost("/api/sync/{table}")]
        public async Task<IActionResult> Sync(string table, [FromBody] AgentSyncBody body, CancellationToken ct)
        {
            var rows = body.Rows.ValueKind == JsonValueKind.Array ? body.Rows.GetRawText() : "[]";
            var tbl = string.IsNullOrWhiteSpace(table) ? body.Table : table;
            var res = await _svc.SyncAsync(ClientId, tbl ?? string.Empty, rows, ct);
            // Always 2xx on success so the agent advances its checkpoint; dedupe is handled server-side.
            return Ok(new { inserted = res.Inserted, received = res.Received });
        }

        [HttpGet("/api/agent-self/active-task")]
        public async Task<IActionResult> ActiveTask([FromQuery] string? user, [FromQuery] string? systemId, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(user)) return NoContent();
            var t = await _svc.GetActiveTaskAsync(ClientId, user, ct);
            if (t is null || string.IsNullOrEmpty(t.TaskId)) return NoContent();
            return Ok(new { taskId = t.TaskId, taskName = t.TaskName });
        }

        [HttpGet("/api/agent-self/commands/pending")]
        public async Task<IActionResult> CommandsPending([FromQuery] string? systemId, [FromQuery] string? hostname, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(systemId))
                return Ok(Array.Empty<object>());

            var commands = await _svc.GetPendingCommandsAsync(ClientId, systemId, hostname, ct);
            // Shape matches the agent's CloudCommand contract: { id, command, payload }.
            var wire = commands.Select(c => new
            {
                id = c.Id,
                command = c.Command,
                payload = new { ScreenCaptureIntervalSeconds = c.ScreenCaptureIntervalSeconds }
            });
            return Ok(wire);
        }

        [HttpPost("/api/agent-self/commands/{id:long}/ack")]
        public async Task<IActionResult> AckCommand(long id, [FromBody] JsonElement body, CancellationToken ct)
        {
            // Agent posts { success, error }. Treat a missing flag as success.
            var success = !(body.ValueKind == JsonValueKind.Object
                && body.TryGetProperty("success", out var s)
                && s.ValueKind == JsonValueKind.False);
            await _svc.AckCommandAsync(ClientId, id, success, ct);
            return Ok(new { acked = id });
        }

        /// <summary>
        /// Receives the actual screenshot image bytes (multipart), stores them in the private
        /// file store (no public URL), and attaches the reference to the agent screenshot row.
        /// Admins read the image through /agent-admin/screenshots/{id}/image.
        /// </summary>
        [HttpPost("/api/agent-self/screenshot")]
        [RequestSizeLimit(20_000_000)]
        public async Task<IActionResult> UploadScreenshot([FromForm] AgentScreenshotForm form, CancellationToken ct)
        {
            if (form.File is null || form.File.Length == 0)
                return BadRequest(new { success = false, message = "No file uploaded." });

            var policy = FileScopePolicies.For(FileScope.Screenshot);
            if (form.File.Length > policy.MaxSizeBytes)
                return BadRequest(new { success = false, message = "Screenshot is too large." });
            var contentType = string.IsNullOrWhiteSpace(form.File.ContentType)
                ? "image/jpeg" : form.File.ContentType.Trim().ToLowerInvariant();
            var extension = contentType switch { "image/jpeg" or "image/jpg" => "jpg", "image/png" => "png", "image/webp" => "webp", _ => null };
            if (extension is null)
                return BadRequest(new { success = false, message = "Only JPEG, PNG or WebP screenshots are accepted." });

            await using var stream = form.File.OpenReadStream();
            var reference = await _files.SaveAsync(ClientId, "agent-screenshots", extension, stream, contentType, ct);

            await _svc.SetScreenshotBlobAsync(new AgentScreenshotBlob
            {
                ClientId = ClientId,
                MachineId = form.MachineId ?? string.Empty,
                SourceRowId = form.SourceRowId,
                BlobUrl = reference,
                UserName = form.UserName,
                Width = form.Width,
                Height = form.Height,
                ImageFormat = form.ImageFormat,
                ImageSizeBytes = form.File.Length,
                WindowCaption = form.WindowCaption,
                CaptureContext = form.CaptureContext,
                TaskId = form.TaskId,
                TaskName = form.TaskName,
                EventTime = form.EventTimestamp
            }, ct);

            return Ok(new { stored = true, sourceRowId = form.SourceRowId });
        }

        /// <summary>Executable names this tenant already has an icon for, so agents upload each program once.</summary>
        [HttpGet("/api/agent-self/app-icons/known")]
        public async Task<IActionResult> KnownAppIcons(CancellationToken ct)
            => Ok(await _svc.ListAppIconKeysAsync(ClientId, ct));

        /// <summary>
        /// Receives one program's icon as a small PNG. It is kept in the database and shown
        /// to admins beside the application name; it is never served from a public URL.
        /// </summary>
        [HttpPost("/api/agent-self/app-icon")]
        [RequestSizeLimit(MaxAppIconBytes + 16_384)]
        public async Task<IActionResult> UploadAppIcon([FromForm] AgentAppIconForm form, CancellationToken ct)
        {
            // File name only: a path or anything odd is refused rather than cleaned up.
            var exe = (form.ExecutableName ?? string.Empty).Trim().ToLowerInvariant();
            if (exe.Length is 0 or > 260 || exe.IndexOfAny(new[] { '/', '\\', ':', '<', '>', '"', '|', '?', '*' }) >= 0)
                return BadRequest(new { success = false, message = "executableName must be a file name." });
            if (form.File is null || form.File.Length == 0 || form.File.Length > MaxAppIconBytes)
                return BadRequest(new { success = false, message = "The icon must be a PNG of at most 64 KB." });

            using var buffer = new MemoryStream();
            await using (var stream = form.File.OpenReadStream())
                await stream.CopyToAsync(buffer, ct);
            var bytes = buffer.ToArray();
            if (bytes.Length < PngSignature.Length || !bytes.AsSpan(0, PngSignature.Length).SequenceEqual(PngSignature))
                return BadRequest(new { success = false, message = "The icon must be a PNG image." });

            await _svc.SaveAppIconAsync(ClientId, exe, Convert.ToBase64String(bytes), ct);
            return Ok(new { stored = true, executableName = exe });
        }

        private const int MaxAppIconBytes = 65_536;
        private static readonly byte[] PngSignature = { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
    }

    /// <summary>Multipart form the agent posts to /api/agent-self/app-icon.</summary>
    public sealed class AgentAppIconForm
    {
        public IFormFile? File { get; set; }
        /// <summary>Executable file name, e.g. "chrome.exe".</summary>
        public string? ExecutableName { get; set; }
    }

    /// <summary>Multipart form the agent posts to /api/agent-self/screenshot.</summary>
    public sealed class AgentScreenshotForm
    {
        public IFormFile? File { get; set; }
        public string? MachineId { get; set; }
        public long SourceRowId { get; set; }
        public string? UserName { get; set; }
        public int? Width { get; set; }
        public int? Height { get; set; }
        public string? ImageFormat { get; set; }
        public string? WindowCaption { get; set; }
        public string? CaptureContext { get; set; }
        public string? TaskId { get; set; }
        public string? TaskName { get; set; }
        public DateTime? EventTimestamp { get; set; }
    }
}
