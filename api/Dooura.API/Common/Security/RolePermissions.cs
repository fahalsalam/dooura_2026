using System.Security.Claims;
using System.Text.Json;
using Dooura.Application.Authentication.DTOs;
using Dooura.Application.EmployeeDashboard.Interfaces;

namespace Dooura.API.Common.Security
{
    /// <summary>
    /// What a role may do, read from its DetailsJson (<c>permission.{module}.{create|view|edit|delete}</c>).
    /// Same rules as auth-permissions.ts in the portal. Anything missing or unreadable means "no".
    /// </summary>
    public sealed class RolePermissions
    {
        private const int AdminRoleId = 1;
        private static readonly RolePermissions None = new(new HashSet<(string, string)>());

        private readonly HashSet<(string Module, string Action)> _granted;

        private RolePermissions(HashSet<(string, string)> granted) => _granted = granted;

        /// <summary>RoleId 1, or role name "Admin".</summary>
        public static bool IsCompanyAdmin(ClaimsPrincipal user) =>
            (int.TryParse(user.FindFirst("RoleId")?.Value, out var roleId) && roleId == AdminRoleId)
            || string.Equals(user.FindFirst(ClaimTypes.Role)?.Value, "Admin", StringComparison.OrdinalIgnoreCase);

        public static bool IsAdminRole(RoleMasterRow role) =>
            role.RoleId == AdminRoleId
            || string.Equals(role.RoleName?.Trim(), "Admin", StringComparison.OrdinalIgnoreCase)
            || string.Equals(role.RoleName?.Trim(), "Administrator", StringComparison.OrdinalIgnoreCase);

        /// <summary>The signed-in user's role, read now so an edited role applies at once. For non-admins.</summary>
        public static async Task<RolePermissions> ForUserAsync(
            ClaimsPrincipal user, IEmployeeDashboardService roles, CancellationToken cancellationToken)
        {
            if (!int.TryParse(user.FindFirst("RoleId")?.Value, out var roleId)
                || !long.TryParse(user.FindFirst("ClientId")?.Value, out var clientId))
                return None;

            var rows = await roles.GetRolesAsync(clientId, roleId, cancellationToken);
            var role = rows.FirstOrDefault(r => r.RoleId == roleId && r.IsActive);
            return role == null ? None : Parse(role.DetailsJson);
        }

        /// <summary>Company admin, or a role with this permission. For use inside an action.</summary>
        public static async Task<bool> UserCanAsync(HttpContext context, string module, string action) =>
            IsCompanyAdmin(context.User)
            || (await ForUserAsync(
                context.User,
                context.RequestServices.GetRequiredService<IEmployeeDashboardService>(),
                context.RequestAborted)).Can(module, action);

        /// <summary>Takes fields the caller may not see out of rows about to be returned.</summary>
        public static void RemoveFields(IEnumerable<dynamic> rows, params string[] fields)
        {
            foreach (IDictionary<string, object?> row in rows)
                foreach (var key in row.Keys.Where(k => fields.Contains(k, StringComparer.OrdinalIgnoreCase)).ToList())
                    row.Remove(key);
        }

        public bool Can(string module, string action) =>
            _granted.Contains((module, action))
            // "reports" is the older single grant for all reports.
            || (module.StartsWith("report:", StringComparison.Ordinal) && _granted.Contains(("reports", action)));

        /// <summary>True when the other role allows nothing that this one does not.</summary>
        public bool Covers(RoleMasterRow other) =>
            !IsAdminRole(other) && Parse(other.DetailsJson)._granted.All(g => Can(g.Module, g.Action));

        private static RolePermissions Parse(string? detailsJson)
        {
            if (string.IsNullOrWhiteSpace(detailsJson)) return None;
            try
            {
                using var doc = JsonDocument.Parse(detailsJson);
                if (doc.RootElement.ValueKind != JsonValueKind.Object
                    || !doc.RootElement.TryGetProperty("permission", out var permission)
                    || permission.ValueKind != JsonValueKind.Object)
                    return None;

                var granted = new HashSet<(string, string)>();
                foreach (var module in permission.EnumerateObject())
                {
                    if (module.Value.ValueKind != JsonValueKind.Object) continue;
                    foreach (var action in module.Value.EnumerateObject())
                        if (action.Value.ValueKind == JsonValueKind.True)
                            granted.Add((module.Name, action.Name));
                }
                return new RolePermissions(granted);
            }
            catch (JsonException)
            {
                return None;
            }
        }
    }
}
