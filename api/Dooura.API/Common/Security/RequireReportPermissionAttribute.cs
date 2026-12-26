using Dooura.API.Common.Models;
using Dooura.Application.EmployeeDashboard.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Dooura.API.Common.Security
{
    /// <summary>
    /// Names the report(s) an action belongs to, by catalog id (reportsCatalog.ts).
    /// View permission on any one of them is enough: a detail panel is opened from several reports.
    /// </summary>
    [AttributeUsage(AttributeTargets.Method, AllowMultiple = false)]
    public sealed class ReportPermissionAttribute : Attribute
    {
        public IReadOnlyList<string> ReportIds { get; }
        public ReportPermissionAttribute(params string[] reportIds) => ReportIds = reportIds;
    }

    /// <summary>
    /// Put on a reports controller, together with [Authorize]. Same rule as canViewReport in the portal:
    /// company admins see everything; anyone else needs View on "reports" (all reports) or on
    /// "report:{id}" in their role. The role is read on every request, so an edited role applies at once.
    /// An action without [ReportPermission] is refused for non-admins.
    /// </summary>
    [AttributeUsage(AttributeTargets.Class, AllowMultiple = false)]
    public sealed class RequireReportPermissionAttribute : Attribute, IAsyncAuthorizationFilter
    {
        public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
        {
            var user = context.HttpContext.User;
            if (user.Identity?.IsAuthenticated != true) return; // [Authorize] answers with 401

            if (RolePermissions.IsCompanyAdmin(user)) return;

            var reportIds = context.ActionDescriptor.EndpointMetadata
                .OfType<ReportPermissionAttribute>().FirstOrDefault()?.ReportIds;

            if (reportIds is { Count: > 0 })
            {
                var permissions = await RolePermissions.ForUserAsync(
                    user,
                    context.HttpContext.RequestServices.GetRequiredService<IEmployeeDashboardService>(),
                    context.HttpContext.RequestAborted);
                if (reportIds.Any(id => permissions.Can($"report:{id}", "view"))) return;
            }

            context.Result = new ObjectResult(ApiResponse.CreateError(
                "You don't have access to this report.", StatusCodes.Status403Forbidden))
            { StatusCode = StatusCodes.Status403Forbidden };
        }
    }
}
