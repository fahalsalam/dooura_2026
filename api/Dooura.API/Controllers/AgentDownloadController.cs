using Dooura.API.Common.Extensions;
using Dooura.API.Services;
using Dooura.Application.AgentGateway.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dooura.API.Controllers
{
    /// <summary>
    /// Serves the agent installer to a browser. A browser download cannot send the user's login,
    /// so the link itself carries the permission: a ten-minute ticket that only a signed-in company
    /// admin can get (GET /agent-admin/installer).
    /// </summary>
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/agent-download")]
    [AllowAnonymous]
    public sealed class AgentDownloadController : ControllerBase
    {
        [HttpGet("{ticket}")]
        public async Task<IActionResult> Download([FromRoute] string ticket,
            [FromServices] AgentInstallerFile installer, [FromServices] IAgentGatewayService agents, CancellationToken ct = default)
        {
            if (ticket.Length > 2000 || installer.ReadTicket(ticket) is not { } clientId)
                return this.ApiNotFound("This download link has expired. Open the portal and press Download again.");
            var file = installer.Find();
            if (file is null)
                return this.ApiNotFound("The agent installer is not available on the server.");
            var key = await agents.GetEnrollmentKeyAsync(clientId, ct);
            if (!AgentInstallerFile.IsFileNameSafe(key))
                return this.ApiNotFound("This company's agent key cannot be used in a file name.");

            Response.Headers["Cache-Control"] = "no-store";
            Response.Headers["X-Content-Type-Options"] = "nosniff";
            return PhysicalFile(file.FullName, "application/octet-stream", installer.DownloadName(file, key!), enableRangeProcessing: true);
        }
    }
}
