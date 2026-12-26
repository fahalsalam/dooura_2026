using Dooura.API.Common.Extensions;
using Dooura.API.Common.Security;
using Dooura.Application.CompanyWorkspace;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    /// <summary>
    /// Tenant-wide data for the admin dashboard and company task list. Company admins only.
    /// Response shapes match the portal's services/companyOverview.ts.
    /// </summary>
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}")]
    [Authorize]
    [RequireCompanyAdmin]
    public class CompanyWorkspaceController : ControllerBase
    {
        private static readonly string[] Ranges = { "7d", "30d", "90d" };
        private readonly ICompanyWorkspaceService _svc;
        public CompanyWorkspaceController(ICompanyWorkspaceService svc) => _svc = svc;

        private bool TryClientId(out long clientId)
            => long.TryParse(User.FindFirst("ClientId")?.Value, out clientId);

        private IActionResult InvalidToken()
            => this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

        [HttpGet("getCompanyTasks")]
        public async Task<IActionResult> Tasks(CancellationToken ct = default)
            => TryClientId(out var clientId)
                ? this.ApiSuccess(await _svc.GetTasksAsync(clientId, ct), "Tasks retrieved")
                : InvalidToken();

        [HttpGet("getCompanyTaskThroughput")]
        public async Task<IActionResult> Throughput([FromQuery] string range = "7d", CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId)) return InvalidToken();
            if (!Ranges.Contains(range))
                return this.ApiBadRequest("Validation failed", new List<string> { "range must be 7d, 30d or 90d." });
            var rows = await _svc.GetThroughputAsync(clientId, range, ct);
            return this.ApiSuccess(new
            {
                range,
                caption = rows.FirstOrDefault()?.Caption,
                points = rows.Select(r => new { r.Label, r.Created, r.Completed })
            }, "Task throughput retrieved");
        }

        [HttpGet("getCompanyOverviewProjects")]
        public async Task<IActionResult> Projects([FromQuery] int projectLimit = 5, CancellationToken ct = default)
        {
            if (!TryClientId(out var clientId)) return InvalidToken();
            if (projectLimit is < 1 or > 20)
                return this.ApiBadRequest("Validation failed", new List<string> { "projectLimit must be from 1 to 20." });
            var rows = await _svc.GetProjectsAsync(clientId, projectLimit, ct);
            return this.ApiSuccess(rows.Select(r => new
            {
                r.ProjectId, r.Name, r.Client, r.Progress, r.Status, r.DueDate,
                owner = r.OwnerUserId is null ? null : new { userId = r.OwnerUserId, name = r.OwnerName, initials = r.OwnerInitials }
            }), "Projects retrieved");
        }
    }
}
