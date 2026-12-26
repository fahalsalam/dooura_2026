using Dooura.API.Common.Models;
using Dooura.Application.EmployeeDashboard.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Dooura.API.Common.Security
{
    /// <summary>
    /// Company admins, or a role with the given permission (e.g. "dash-finance", "view").
    /// Use together with [Authorize]. The role is read on every request.
    /// </summary>
    [AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = false)]
    public sealed class RequirePermissionAttribute : Attribute, IAsyncAuthorizationFilter
    {
        private readonly string _module;
        private readonly string _action;

        public RequirePermissionAttribute(string module, string action)
        {
            _module = module;
            _action = action;
        }

        /// <summary>A second module that is enough on its own, for data two pages share.</summary>
        public string? OrModule { get; set; }

        public string Message { get; set; } = "You don't have access to this information.";

        public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
        {
            var user = context.HttpContext.User;
            if (user.Identity?.IsAuthenticated != true) return; // [Authorize] answers with 401
            if (RolePermissions.IsCompanyAdmin(user)) return;

            var permissions = await RolePermissions.ForUserAsync(
                user,
                context.HttpContext.RequestServices.GetRequiredService<IEmployeeDashboardService>(),
                context.HttpContext.RequestAborted);
            if (permissions.Can(_module, _action) || (OrModule != null && permissions.Can(OrModule, _action))) return;

            context.Result = new ObjectResult(ApiResponse.CreateError(Message, StatusCodes.Status403Forbidden))
            { StatusCode = StatusCodes.Status403Forbidden };
        }
    }
}
