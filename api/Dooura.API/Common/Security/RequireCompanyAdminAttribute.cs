using Dooura.API.Common.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Dooura.API.Common.Security
{
    /// <summary>
    /// Allows only a company admin (RoleId 1, or role name "Admin") — the same rule
    /// OnboardingController applies. Use together with [Authorize].
    /// Monitoring data and login mapping must not be reachable by ordinary employees.
    /// </summary>
    [AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = false)]
    public sealed class RequireCompanyAdminAttribute : Attribute, IAuthorizationFilter
    {
        /// <summary>Shown to a signed-in user who is not an admin.</summary>
        public string Message { get; set; } = "Only a company admin can access agent monitoring data.";

        public void OnAuthorization(AuthorizationFilterContext context)
        {
            var user = context.HttpContext.User;
            if (user.Identity?.IsAuthenticated != true) return; // [Authorize] answers with 401

            if (!RolePermissions.IsCompanyAdmin(user))
                context.Result = new ObjectResult(ApiResponse.CreateError(
                    Message, StatusCodes.Status403Forbidden))
                { StatusCode = StatusCodes.Status403Forbidden };
        }
    }
}
