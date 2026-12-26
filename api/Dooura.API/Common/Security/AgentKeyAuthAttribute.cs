using Dooura.Application.AgentGateway.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Dooura.API.Common.Security
{
    /// <summary>
    /// Authenticates monitoring-agent requests by a tenant "agent key" presented as
    /// <c>Authorization: Bearer &lt;key&gt;</c> (or <c>X-Agent-Key</c>). On success the
    /// resolved tenant ClientID is stashed in <c>HttpContext.Items["AgentClientId"]</c>.
    ///
    /// This is deliberately separate from the user JWT scheme: it only guards the
    /// dedicated agent routes (/api/sync, /api/agent-self), so there is no collision
    /// with the Bearer JWTs used by human users elsewhere.
    /// </summary>
    [AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = false)]
    public sealed class AgentKeyAuthAttribute : Attribute, IAsyncAuthorizationFilter
    {
        public const string ClientIdItem = "AgentClientId";

        public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
        {
            var http = context.HttpContext;

            string? key = null;
            var auth = http.Request.Headers["Authorization"].ToString();
            if (!string.IsNullOrEmpty(auth) && auth.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                key = auth.Substring("Bearer ".Length).Trim();
            if (string.IsNullOrWhiteSpace(key))
                key = http.Request.Headers["X-Agent-Key"].ToString();

            if (string.IsNullOrWhiteSpace(key))
            {
                context.Result = new UnauthorizedObjectResult(new { success = false, message = "Missing agent key" });
                return;
            }

            if (http.RequestServices.GetService(typeof(IAgentGatewayService)) is not IAgentGatewayService svc)
            {
                context.Result = new ObjectResult(new { success = false, message = "Agent gateway unavailable" }) { StatusCode = 503 };
                return;
            }

            var clientId = await svc.ResolveClientIdAsync(key, http.RequestAborted);
            if (clientId is null)
            {
                context.Result = new UnauthorizedObjectResult(new { success = false, message = "Invalid agent key" });
                return;
            }

            http.Items[ClientIdItem] = clientId.Value;
        }
    }
}
