using Dooura.API.Common.Extensions;
using Dooura.API.Common.Security;
using Dooura.API.Services;
using Dooura.Application.AgentGateway.DTOs;
using Dooura.Application.AgentGateway.Interfaces;
using Dooura.Application.Common.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    /// <summary>
    /// Admin (JWT-protected) management of the monitoring-agent identity links:
    ///   GET  /agent-admin/mappings[?onlyUnmapped=true]   logins → employees
    ///   GET  /agent-admin/unmapped                       logins seen but not yet mapped
    ///   POST /agent-admin/map                            map (or clear) a login → employee
    ///   GET  /agent-admin/devices                        PCs reporting for this tenant
    ///   GET  /agent-admin/task-report[/detail|/screenshots]  Task Activity report
    ///   GET  /agent-admin/team-day                           each person's day as work blocks
    ///   GET  /agent-admin/screenshots/{id}/image             one screenshot image
    /// Tenant-scoped by the ClientId claim in the caller's JWT; company admins only.
    /// </summary>
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/agent-admin")]
    [Authorize]
    [RequireCompanyAdmin]
    public class AgentAdminController : ControllerBase
    {
        private readonly IAgentGatewayService _svc;
        public AgentAdminController(IAgentGatewayService svc) => _svc = svc;

        private bool TryClientId(out long clientId)
        {
            clientId = 0;
            var c = User.FindFirst("ClientId")?.Value;
            return !string.IsNullOrEmpty(c) && long.TryParse(c, out clientId);
        }

        [HttpGet("mappings")]
        public async Task<IActionResult> Mappings([FromQuery] bool onlyUnmapped = false, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            var rows = await _svc.ListMappingsAsync(clientId, onlyUnmapped, ct);
            return this.ApiSuccess(rows, "Mappings retrieved");
        }

        [HttpGet("unmapped")]
        public async Task<IActionResult> Unmapped(CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            var rows = await _svc.ListMappingsAsync(clientId, onlyUnmapped: true, ct);
            return this.ApiSuccess(rows, "Unmapped logins retrieved");
        }

        [HttpPost("map")]
        public async Task<IActionResult> Map([FromBody] MapUserRequest request, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (string.IsNullOrWhiteSpace(request.WindowsLogin))
                return this.ApiBadRequest("Validation failed", new List<string> { "windowsLogin is required." });

            await _svc.MapUserAsync(clientId, request.WindowsLogin.Trim(), request.UserId, ct);
            return this.ApiSuccess(new { windowsLogin = request.WindowsLogin, userId = request.UserId },
                request.UserId.HasValue ? "Login mapped" : "Mapping cleared");
        }

        [HttpGet("devices")]
        public async Task<IActionResult> Devices(CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            var rows = await _svc.ListDevicesAsync(clientId, ct);
            return this.ApiSuccess(rows, "Devices retrieved");
        }

        /// <summary>Active time and screenshots per task + person. Range is [from, to); send offsets or UTC (Z).</summary>
        [HttpGet("task-report")]
        public async Task<IActionResult> TaskReport([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to,
            [FromQuery] int? userId = null, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (from is null || to is null || from >= to)
                return this.ApiBadRequest("Validation failed", new List<string> { "from and to are required, and from must be before to." });
            var rows = await _svc.GetTaskReportAsync(clientId, from.Value, to.Value, userId, ct);
            return this.ApiSuccess(rows, "Task activity retrieved");
        }

        /// <summary>Each person's day as work blocks. Range is [from, to), at most 2 days.</summary>
        [HttpGet("team-day")]
        public async Task<IActionResult> TeamDay([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (from is null || to is null || from >= to || to - from > TimeSpan.FromDays(2))
                return this.ApiBadRequest("Validation failed", new List<string> { "from and to are required, from must be before to, and the range can be at most 2 days." });
            return this.ApiSuccess(await _svc.GetTeamDayAsync(clientId, from.Value, to.Value, ct), "Team day retrieved");
        }

        /// <summary>Active time per local day, split by task timer. Range is [from, to), at most 92 days.</summary>
        [HttpGet("daily-activity")]
        public async Task<IActionResult> DailyActivity([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to,
            [FromQuery] int tzOffsetMinutes = 0, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (from is null || to is null || from >= to || to - from > TimeSpan.FromDays(92))
                return this.ApiBadRequest("Validation failed", new List<string> { "from and to are required, from must be before to, and the range can be at most 92 days." });
            var offset = Math.Clamp(tzOffsetMinutes, -840, 840);
            return this.ApiSuccess(await _svc.GetDailyActivityAsync(clientId, from.Value, to.Value, offset, ct), "Daily activity retrieved");
        }

        /// <summary>Applications by active time. Range is [from, to), at most 92 days.</summary>
        [HttpGet("top-apps")]
        public async Task<IActionResult> TopApps([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to,
            [FromQuery] int top = 6, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (from is null || to is null || from >= to || to - from > TimeSpan.FromDays(92))
                return this.ApiBadRequest("Validation failed", new List<string> { "from and to are required, from must be before to, and the range can be at most 92 days." });
            return this.ApiSuccess(await _svc.GetTopAppsAsync(clientId, from.Value, to.Value, Math.Clamp(top, 1, 20), ct), "Top applications retrieved");
        }

        /// <summary>The whole company's monitored work: totals, days, people, apps, websites. Range is [from, to), at most 92 days.</summary>
        [HttpGet("overview")]
        public async Task<IActionResult> Overview([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to,
            [FromQuery] int tzOffsetMinutes = 0, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (from is null || to is null || from >= to || to - from > TimeSpan.FromDays(92))
                return this.ApiBadRequest("Validation failed", new List<string> { "from and to are required, from must be before to, and the range can be at most 92 days." });
            return this.ApiSuccess(await _svc.GetOverviewAsync(clientId, from.Value, to.Value, Math.Clamp(tzOffsetMinutes, -840, 840), ct), "Monitoring overview retrieved");
        }

        /// <summary>Every program the company used. Range is [from, to), at most 92 days.</summary>
        [HttpGet("apps")]
        public Task<IActionResult> Apps([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to, CancellationToken ct = default)
            => RangeQuery(from, to, async (clientId, f, t) => await _svc.ListAppsAsync(clientId, f, t, ct), "Applications retrieved");

        /// <summary>Who used one program, and in which windows.</summary>
        [HttpGet("apps/detail")]
        public Task<IActionResult> AppDetail([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to, [FromQuery] string? applicationName, CancellationToken ct = default)
            => string.IsNullOrWhiteSpace(applicationName)
                ? Task.FromResult(this.ApiBadRequest("Validation failed", new List<string> { "applicationName is required." }))
                : RangeQuery(from, to, async (clientId, f, t) => await _svc.GetAppDetailAsync(clientId, f, t, applicationName.Trim(), ct), "Application detail retrieved");

        /// <summary>Every website domain the company visited. Range is [from, to), at most 92 days.</summary>
        [HttpGet("sites")]
        public Task<IActionResult> Sites([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to, CancellationToken ct = default)
            => RangeQuery(from, to, async (clientId, f, t) => await _svc.ListSitesAsync(clientId, f, t, ct), "Websites retrieved");

        /// <summary>Who visited one domain, and which pages (titles only).</summary>
        [HttpGet("sites/detail")]
        public Task<IActionResult> SiteDetail([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to, [FromQuery] string? domain, CancellationToken ct = default)
            => string.IsNullOrWhiteSpace(domain)
                ? Task.FromResult(this.ApiBadRequest("Validation failed", new List<string> { "domain is required." }))
                : RangeQuery(from, to, async (clientId, f, t) => await _svc.GetSiteDetailAsync(clientId, f, t, domain.Trim(), ct), "Website detail retrieved");

        /// <summary>
        /// The agent installer for this company: its version and size, and a link that downloads it
        /// with the company's key in the file name. The link works for ten minutes.
        /// </summary>
        [HttpGet("installer")]
        public async Task<IActionResult> Installer([FromServices] AgentInstallerFile installer, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            return this.ApiSuccess(await installer.DescribeAsync(clientId, _svc, ct), "Agent installer retrieved");
        }

        /// <summary>Idle and away time per day and per person. minSeconds: shorter pauses are ignored. Range is [from, to), at most 92 days.</summary>
        [HttpGet("idle")]
        public async Task<IActionResult> Idle([FromQuery] AgentIdleQuery query, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (InvalidIdleQuery(query) is { } problem)
                return this.ApiBadRequest("Validation failed", new List<string> { problem });
            return this.ApiSuccess(await _svc.GetIdleReportAsync(clientId, query, ct), "Idle time retrieved");
        }

        /// <summary>The pauses themselves, newest first; everyone's, or one employee's or unlinked login's.</summary>
        [HttpGet("idle/periods")]
        public async Task<IActionResult> IdlePeriods([FromQuery] AgentIdleQuery query, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (InvalidIdleQuery(query) is { } problem)
                return this.ApiBadRequest("Validation failed", new List<string> { problem });
            query.WindowsLogin = string.IsNullOrWhiteSpace(query.WindowsLogin) ? null : query.WindowsLogin.Trim();
            query.Page = Math.Max(query.Page, 1);
            query.PageSize = Math.Clamp(query.PageSize, 1, 200);
            return this.ApiSuccess(await _svc.ListIdlePeriodsAsync(clientId, query, ct), "Idle periods retrieved");
        }

        private static string? InvalidIdleQuery(AgentIdleQuery query)
        {
            if (query.From >= query.To || query.To - query.From > TimeSpan.FromDays(92))
                return "from and to are required, from must be before to, and the range can be at most 92 days.";
            query.TzOffsetMinutes = Math.Clamp(query.TzOffsetMinutes, -840, 840);
            query.MinSeconds = Math.Clamp(query.MinSeconds, 0, 24 * 60 * 60);
            return null;
        }

        /// <summary>Every PC running the agent, with its last contact, last data and what is pending.</summary>
        [HttpGet("devices/health")]
        public async Task<IActionResult> DeviceHealth(CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            return this.ApiSuccess(await _svc.ListDeviceHealthAsync(clientId, ct), "Device health retrieved");
        }

        /// <summary>One PC: who uses it, and its last 14 days of activity and screenshots.</summary>
        [HttpGet("devices/detail")]
        public async Task<IActionResult> DeviceDetail([FromQuery] string? machineId, [FromQuery] int tzOffsetMinutes = 0, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (string.IsNullOrWhiteSpace(machineId) || machineId.Length > 64)
                return this.ApiBadRequest("Validation failed", new List<string> { "machineId is required." });
            return this.ApiSuccess(await _svc.GetDeviceDetailAsync(clientId, machineId.Trim(), Math.Clamp(tzOffsetMinutes, -840, 840), ct), "Device detail retrieved");
        }

        /// <summary>Who was captured in the period, and how often. Range is [from, to), at most 92 days.</summary>
        [HttpGet("screenshots/people")]
        public Task<IActionResult> ScreenshotPeople([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to, CancellationToken ct = default)
            => RangeQuery(from, to, async (clientId, f, t) => await _svc.ListScreenshotPeopleAsync(clientId, f, t, ct), "Screenshot people retrieved");

        /// <summary>The company's screenshots, newest first. Optional: one person, and text in the window title or task.</summary>
        [HttpGet("screenshots")]
        public async Task<IActionResult> Screenshots([FromQuery] AgentScreenshotQuery query, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (query.From >= query.To || query.To - query.From > TimeSpan.FromDays(92))
                return this.ApiBadRequest("Validation failed", new List<string> { "from and to are required, from must be before to, and the range can be at most 92 days." });
            query.Search = query.Search?.Trim() is { Length: > 0 } text ? text[..Math.Min(text.Length, 200)] : null;
            query.WindowsLogin = string.IsNullOrWhiteSpace(query.WindowsLogin) ? null : query.WindowsLogin.Trim();
            query.Page = Math.Max(query.Page, 1);
            query.PageSize = Math.Clamp(query.PageSize, 1, 100);
            return this.ApiSuccess(await _svc.ListScreenshotsAsync(clientId, query, ct), "Screenshots retrieved");
        }

        /// <summary>Rated time per day, person and category. Range is [from, to), at most 92 days.</summary>
        [HttpGet("productivity")]
        public Task<IActionResult> Productivity([FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to,
            [FromQuery] int tzOffsetMinutes = 0, CancellationToken ct = default)
            => RangeQuery(from, to, async (clientId, f, t) => await _svc.GetProductivityAsync(clientId, f, t, Math.Clamp(tzOffsetMinutes, -840, 840), ct), "Productivity retrieved");

        /// <summary>Every rule that puts a program or website in a category.</summary>
        [HttpGet("productivity/rules")]
        public async Task<IActionResult> Rules(CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            return this.ApiSuccess(await _svc.ListRulesAsync(clientId, ct), "Rules retrieved");
        }

        /// <summary>Adds a category, or changes one when categoryId is sent.</summary>
        [HttpPost("productivity/categories")]
        public async Task<IActionResult> SaveCategory([FromBody] AgentCategoryRequest request, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            request.Name = request.Name?.Trim();
            if (string.IsNullOrEmpty(request.Name) || request.Name.Length > 100)
                return this.ApiBadRequest("Validation failed", new List<string> { "A name of up to 100 characters is required." });
            if (request.Rating is < 0 or > 2)
                return this.ApiBadRequest("Validation failed", new List<string> { "rating must be 0, 1 or 2." });
            if (request.Color is null || !System.Text.RegularExpressions.Regex.IsMatch(request.Color, "^#[0-9a-fA-F]{6}$"))
                return this.ApiBadRequest("Validation failed", new List<string> { "color must look like #1a2b3c." });
            return Saved(await _svc.SaveCategoryAsync(clientId, request, ct), "Category saved");
        }

        /// <summary>Removes a category and its rules.</summary>
        [HttpDelete("productivity/categories/{categoryId:int}")]
        public async Task<IActionResult> DeleteCategory([FromRoute] int categoryId, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            return Saved(await _svc.DeleteCategoryAsync(clientId, categoryId, ct), "Category removed");
        }

        /// <summary>Puts a program (matchType 0) or website (matchType 1) in a category; one that already has a rule is moved.</summary>
        [HttpPost("productivity/rules")]
        public async Task<IActionResult> SaveRule([FromBody] AgentRuleRequest request, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (request.MatchType is not (0 or 1))
                return this.ApiBadRequest("Validation failed", new List<string> { "matchType must be 0 (program) or 1 (website)." });
            var pattern = NormalizePattern(request.MatchType, request.Pattern);
            if (pattern is null)
                return this.ApiBadRequest("Validation failed", new List<string>
                {
                    request.MatchType == 0 ? "Enter the program's file name, such as excel.exe." : "Enter the website's domain, such as example.com."
                });
            return Saved(await _svc.SaveRuleAsync(clientId, request.MatchType, pattern, request.CategoryId, ct), "Rule saved");
        }

        [HttpDelete("productivity/rules/{ruleId:int}")]
        public async Task<IActionResult> DeleteRule([FromRoute] int ruleId, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            return Saved(await _svc.DeleteRuleAsync(clientId, ruleId, ct), "Rule removed");
        }

        private IActionResult Saved(AgentSaveResult result, string message)
            => result.Ok
                ? this.ApiSuccess(new { id = result.Id }, message)
                : this.ApiBadRequest(result.Message ?? "Nothing was saved.", new List<string> { result.Message ?? "Nothing was saved." });

        /// <summary>
        /// A program rule is a bare file name; a website rule is a bare domain, so a pasted address
        /// loses its scheme, "www.", port and path. Null when nothing usable is left.
        /// </summary>
        private static string? NormalizePattern(int matchType, string? raw)
        {
            var value = (raw ?? string.Empty).Trim().ToLowerInvariant();
            if (matchType == 0)
            {
                value = value[(value.LastIndexOfAny(new[] { '\\', '/' }) + 1)..];
                return value.Length is > 0 and <= 260 && value.IndexOfAny(Path.GetInvalidFileNameChars()) < 0 ? value : null;
            }
            var scheme = value.IndexOf("://", StringComparison.Ordinal);
            if (scheme >= 0) value = value[(scheme + 3)..];
            var end = value.IndexOfAny(new[] { '/', '?', '#', ':' });
            if (end >= 0) value = value[..end];
            if (value.StartsWith("www.", StringComparison.Ordinal)) value = value[4..];
            value = value.Trim('.');
            return value.Length is > 0 and <= 255 && System.Text.RegularExpressions.Regex.IsMatch(value, @"^[a-z0-9]([a-z0-9\-\.]*[a-z0-9])?$") ? value : null;
        }

        /// <summary>Checks the tenant and the [from, to) range (at most 92 days), then runs the query.</summary>
        private async Task<IActionResult> RangeQuery<T>(DateTimeOffset? from, DateTimeOffset? to, Func<long, DateTimeOffset, DateTimeOffset, Task<T>> run, string message)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (from is null || to is null || from >= to || to - from > TimeSpan.FromDays(92))
                return this.ApiBadRequest("Validation failed", new List<string> { "from and to are required, from must be before to, and the range can be at most 92 days." });
            return this.ApiSuccess(await run(clientId, from.Value, to.Value), message);
        }

        /// <summary>One person's monitored work: totals, days, apps, websites, windows. Range is [from, to), at most 92 days.</summary>
        [HttpGet("employee")]
        public async Task<IActionResult> Employee([FromQuery] AgentEmployeeQuery query, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (InvalidEmployeeQuery(query) is { } problem)
                return this.ApiBadRequest("Validation failed", new List<string> { problem });
            query.TzOffsetMinutes = Math.Clamp(query.TzOffsetMinutes, -840, 840);
            return this.ApiSuccess(await _svc.GetEmployeeActivityAsync(clientId, query, ct), "Employee activity retrieved");
        }

        /// <summary>One person's screenshots, newest first.</summary>
        [HttpGet("employee/screenshots")]
        public async Task<IActionResult> EmployeeScreenshots([FromQuery] AgentEmployeeQuery query,
            [FromQuery] int page = 1, [FromQuery] int pageSize = 12, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (InvalidEmployeeQuery(query) is { } problem)
                return this.ApiBadRequest("Validation failed", new List<string> { problem });
            return this.ApiSuccess(await _svc.GetEmployeeScreenshotsAsync(clientId, query, page, pageSize, ct), "Screenshots retrieved");
        }

        private static string? InvalidEmployeeQuery(AgentEmployeeQuery query)
        {
            if (query.From >= query.To || query.To - query.From > TimeSpan.FromDays(92))
                return "from and to are required, from must be before to, and the range can be at most 92 days.";
            if (query.UserId is null && string.IsNullOrWhiteSpace(query.WindowsLogin))
                return "userId or windowsLogin is required.";
            return null;
        }

        /// <summary>Applications and work blocks for one report line.</summary>
        [HttpGet("task-report/detail")]
        public async Task<IActionResult> TaskReportDetail([FromQuery] AgentTaskReportKey key, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (key.From >= key.To)
                return this.ApiBadRequest("Validation failed", new List<string> { "from and to are required, and from must be before to." });
            return this.ApiSuccess(await _svc.GetTaskReportDetailAsync(clientId, key, ct), "Task activity detail retrieved");
        }

        /// <summary>One screenshot's image bytes. The only way to view an agent screenshot.</summary>
        [HttpGet("screenshots/{screenshotId:long}/image")]
        public async Task<IActionResult> ScreenshotImage([FromRoute] long screenshotId,
            [FromServices] IPrivateFileStore files, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            var reference = await _svc.GetScreenshotReferenceAsync(clientId, screenshotId, ct);
            var stream = reference is null ? null : await files.OpenReadAsync(clientId, reference, ct);
            if (stream is null) return this.ApiNotFound("Screenshot image not found");

            Response.Headers["Cache-Control"] = "no-store";
            Response.Headers["X-Content-Type-Options"] = "nosniff";
            var contentType = Path.GetExtension(reference)?.ToLowerInvariant() switch
            {
                ".png" => "image/png",
                ".webp" => "image/webp",
                _ => "image/jpeg"
            };
            return File(stream, contentType);
        }

        /// <summary>Screenshots for one report line, newest first.</summary>
        [HttpGet("task-report/screenshots")]
        public async Task<IActionResult> TaskReportScreenshots([FromQuery] AgentTaskReportKey key,
            [FromQuery] int page = 1, [FromQuery] int pageSize = 24, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId))
                return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });
            if (key.From >= key.To)
                return this.ApiBadRequest("Validation failed", new List<string> { "from and to are required, and from must be before to." });
            return this.ApiSuccess(await _svc.GetTaskReportScreenshotsAsync(clientId, key, page, pageSize, ct), "Screenshots retrieved");
        }
    }
}
