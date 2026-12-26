using Dooura.Application.UserMaster.DTOs;
using Dooura.Application.UserMaster.Interfaces;
using Dooura.Application.TeamMaster.DTOs;
using Dooura.Application.TeamMaster.Interfaces;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.EmployeeDashboard.Interfaces;
using Dooura.API.Common.Extensions;
using Dooura.API.Common.Models;
using Dooura.API.Common.Security;
using Dooura.Infrastructure.UserMaster;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using System.Text.Json;

namespace Dooura.API.Controllers
{
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/")]
    [Authorize] // Protect all endpoints with JWT authentication
    public class UsersController : ControllerBase
    {
        #region Fields and Constructor

        /// <summary>Minimum portal password length.</summary>
        private const int MinPortalPasswordLength = 8;

        private readonly IUserService _userService;
        private readonly ITeamService _teamService;
        private readonly ITenantService _tenantService;
        private readonly IEmployeeDashboardService _roleService;

        public UsersController(IUserService userService, ITeamService teamService, ITenantService tenantService, IEmployeeDashboardService roleService)
        {
            _userService = userService;
            _teamService = teamService;
            _tenantService = tenantService;
            _roleService = roleService;
        }

        #endregion

        #region Who may create and edit employees

        private IActionResult Forbidden(string message) =>
            StatusCode(StatusCodes.Status403Forbidden, ApiResponse.CreateError(message, StatusCodes.Status403Forbidden));

        /// <summary>
        /// Null when allowed. A non-admin needs "employees: create" and cannot hand out a role
        /// that allows more than their own.
        /// </summary>
        private async Task<IActionResult?> RefuseCreateAsync(CreateUserRequest request, long clientId)
        {
            if (RolePermissions.IsCompanyAdmin(User)) return null;

            var mine = await RolePermissions.ForUserAsync(User, _roleService, HttpContext.RequestAborted);
            if (!mine.Can("employees", "create"))
                return Forbidden("You don't have access to add employees.");

            var role = (await _roleService.GetRolesAsync(clientId, request.RoleId, HttpContext.RequestAborted))
                .FirstOrDefault(r => r.RoleId == request.RoleId && r.IsActive);
            return role != null && mine.Covers(role)
                ? null
                : Forbidden("You can't give an employee a role with more access than your own. Ask a company admin.");
        }

        /// <summary>
        /// Null when allowed. A non-admin needs "employees: edit" and cannot change the role or the
        /// sign-in details: a new password on an admin's account would be a way to become admin.
        /// Leaving them blank keeps what is stored.
        /// </summary>
        private async Task<IActionResult?> RefuseEditAsync(int userId, UpdateUserRequest request, long clientId)
        {
            if (RolePermissions.IsCompanyAdmin(User)) return null;

            var mine = await RolePermissions.ForUserAsync(User, _roleService, HttpContext.RequestAborted);
            if (!mine.Can("employees", "edit"))
                return Forbidden("You don't have access to edit employees.");

            // Through JSON, because the rows are dynamic and their column casing is the procedure's.
            using var users = JsonDocument.Parse(JsonSerializer.Serialize(await _userService.GetAllUsersAsync(clientId)));
            var current = users.RootElement.EnumerateArray()
                .FirstOrDefault(u => u.GetProperty("userId").GetInt32() == userId);
            if (current.ValueKind != JsonValueKind.Object)
                return ControllerBaseExtensions.ApiNotFound(this, "User not found or already inactive");

            var currentRole = current.GetProperty("roleId");
            if (currentRole.ValueKind != JsonValueKind.Number || currentRole.GetInt32() != request.RoleId)
                return Forbidden("Only a company admin can change an employee's role.");

            var details = current.GetProperty("userDetailsJson").GetString();
            var signInEmail = UserDetailsPrivacy.ReadString(details, "portalUserEmail");
            if (!string.IsNullOrWhiteSpace(request.PortalPassword)
                || (!string.IsNullOrWhiteSpace(request.PortalUserEmail) && request.PortalUserEmail != signInEmail))
                return Forbidden("Only a company admin can change an employee's sign-in email or password.");

            return null;
        }

        #endregion

        #region User Creation

        /// <summary>
        /// Create a new user (Flag 100)
        /// </summary>
        /// <param name="request">User creation data</param>
        /// <returns>Created user ID</returns>
        [HttpPost("postuser")] // POST api/v1/usermaster/post
        public async Task<IActionResult> CreateUser([FromBody] CreateUserRequest request)
        {
            try
            {
                // Get clientId from JWT token claims
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                if (await RefuseCreateAsync(request, clientId) is { } refused) return refused;

                if (!string.IsNullOrEmpty(request.PortalPassword) && request.PortalPassword.Length < MinPortalPasswordLength)
                {
                    return this.ApiBadRequest("Password too short",
                        new List<string>
                        {
                            $"The portal password must be at least {MinPortalPasswordLength} characters."
                        });
                }

                // Get tenant context using the ClientId from the token
                var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
                
                if (!tenantContext.IsValid)
                {
                    return this.ApiBadRequest("Invalid tenant", 
                        new List<string> { $"No valid tenant found for ClientId: {clientId}" });
                }
                
                var outcome = await _userService.CreateUserAsync(request, clientId);

                return this.ApiCreated(new { userId = outcome.UserId }, "User created successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", 
                    new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create user");
            }
        }

        #endregion

        #region User Retrieval

        /// <summary>
        /// Get all active users (Flag 101)
        /// </summary>
        /// <returns>List of active users</returns>
        [HttpGet("getAllusers")] // GET api/v1/usermaster/users
        public async Task<IActionResult> GetAllUsers(
            [FromQuery] string? employeeName = null,
            [FromQuery] string? email = null,
            [FromQuery] string? department = null,
            [FromQuery] decimal? hourlyRate = null)
        {
            try
            {
                // Get clientId from JWT token claims
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token", 
                        new List<string> { "ClientId not found in JWT token." });
                }

                // Pay is for admins and for people who can edit it. The rate filter would give it away too.
                var showPay = RolePermissions.IsCompanyAdmin(User)
                    || (await RolePermissions.ForUserAsync(User, _roleService, HttpContext.RequestAborted)).Can("employees", "edit");

                var users = await _userService.GetAllUsersAsync(clientId, employeeName, email, department, showPay ? hourlyRate : null);
                if (!showPay)
                    foreach (IDictionary<string, object?> user in users)
                        UserDetailsPrivacy.RemovePay(user);

                return this.ApiSuccess(users, "Users retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve users");
            }
        }

        #endregion

        #region User Update

        /// <summary>
        /// Update an existing user (Flag 103). Same request shape as Create, without password.
        /// </summary>
        /// <param name="userId">User ID to update (from header)</param>
        /// <param name="request">Updated user data: name, email, role, hourlyRate, userDetails</param>
        /// <returns>Update operation result</returns>
        [HttpPut("putUser")] // PUT api/v1/putUser
        public async Task<IActionResult> UpdateUser([FromHeader]int userId, [FromBody] UpdateUserRequest request)
        {
            try
            {
                // Get clientId from JWT token claims
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                // Blank means "keep the current password"; a new one must meet the minimum.
                if (!string.IsNullOrWhiteSpace(request.PortalPassword) && request.PortalPassword.Length < MinPortalPasswordLength)
                {
                    return this.ApiBadRequest("Password too short",
                        new List<string>
                        {
                            $"The portal password must be at least {MinPortalPasswordLength} characters."
                        });
                }

                if (await RefuseEditAsync(userId, request, clientId) is { } refused) return refused;

                var outcome = await _userService.UpdateUserAsync(userId, request, clientId);

                var spMessage = "User updated successfully";
                try
                {
                    var raw = ((dynamic?)outcome.Result)?.Message?.ToString();
                    if (!string.IsNullOrWhiteSpace(raw)) spMessage = raw!;
                }
                catch { /* SP row has no Message column — keep the default */ }

                if (spMessage.Contains("not found"))
                    return ControllerBaseExtensions.ApiNotFound(this, spMessage);

                return ControllerBaseExtensions.ApiSuccess(this, new { userId = outcome.UserId }, spMessage);
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update user");
            }
        }

        #endregion

        #region User Status Management

        /// <summary>
        /// Activate/Deactivate a user (Flag 104) - Toggle user status
        /// </summary>
        /// <param name="userId">User ID to activate/deactivate (from header)</param>
        /// <param name="isActive">Set to true to activate, false to deactivate (from header, default: false)</param>
        /// <returns>Activation/Deactivation operation result</returns>
        [RequireCompanyAdmin]
        [HttpDelete("userDeactivate")] // DELETE api/v1/usermaster/userDeactivate
        public async Task<IActionResult> ToggleUserStatus([FromHeader]int userId, [FromHeader]bool isActive = false)
        {
            try
            {
                // Get clientId from JWT token claims
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token", 
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _userService.ToggleUserStatusAsync(userId, clientId, isActive);
                
                // Handle dynamic result - check if it has Success property
                try
                {
                    var success = ((dynamic)result)?.Success ?? true;
                    string message = ((dynamic)result)?.Message?.ToString() ?? 
                                   (isActive ? "User activated successfully" : "User deactivated successfully");
                    
                    if (!success || message.Contains("not found"))
                    {
                        return this.ApiNotFound(message);
                    }
                    
                    // Cast dynamic to object to work with extension method
                    return this.ApiSuccess((object)result, message);
                }
                catch
                {
                    // If result doesn't have Success/Message properties, assume success
                    string defaultMessage = isActive ? "User activated successfully" : "User deactivated successfully";
                    return this.ApiSuccess((object)result, defaultMessage);
                }
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to toggle user status");
            }
        }

        #endregion

        #region Team Master

        /// <summary>
        /// Create a new team (Flag 200)
        /// </summary>
        /// <param name="request">Team creation data: teamName, memberIds</param>
        /// <returns>Created team ID</returns>
        [HttpPost("postTeam")]
        public async Task<IActionResult> CreateTeam([FromBody] CreateTeamRequest request)
        {
            try
            {
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
                if (!tenantContext.IsValid)
                {
                    return this.ApiBadRequest("Invalid tenant",
                        new List<string> { $"No valid tenant found for ClientId: {clientId}" });
                }

                var teamId = await _teamService.CreateTeamAsync(request, clientId);
                return this.ApiCreated(new { teamId }, "Team created successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error",
                    new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create team");
            }
        }

        /// <summary>
        /// Get all active teams with member details (Flag 201)
        /// </summary>
        /// <returns>List of teams with employees</returns>
        [HttpGet("getAllTeams")]
        public async Task<IActionResult> GetAllTeams()
        {
            try
            {
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var teams = await _teamService.GetAllTeamsAsync(clientId);
                return this.ApiSuccess(teams, "Teams retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve teams");
            }
        }

        /// <summary>
        /// Update an existing team (Flag 202)
        /// </summary>
        /// <param name="teamId">Team ID to update (from header)</param>
        /// <param name="request">Updated team data: teamName, memberIds (both optional)</param>
        /// <returns>Update operation result</returns>
        [HttpPut("putTeam")]
        public async Task<IActionResult> UpdateTeam([FromHeader] int teamId, [FromBody] UpdateTeamRequest request)
        {
            try
            {
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _teamService.UpdateTeamAsync(teamId, request, clientId);

                try
                {
                    string message = ((dynamic)result)?.Message?.ToString() ?? "Team updated successfully";
                    if (message.Contains("not found"))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                    return ControllerBaseExtensions.ApiSuccess(this, (object)result, message);
                }
                catch
                {
                    return ControllerBaseExtensions.ApiSuccess(this, (object)result, "Team updated successfully");
                }
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update team");
            }
        }

        /// <summary>
        /// Activate/Deactivate a team (Flag 203) - Toggle team status
        /// </summary>
        /// <param name="teamId">Team ID to activate/deactivate (from header)</param>
        /// <param name="isActive">Set to true to activate, false to deactivate (from header, default: false)</param>
        /// <returns>Activation/Deactivation operation result</returns>
        [HttpDelete("teamDeactivate")]
        public async Task<IActionResult> ToggleTeamStatus([FromHeader] int teamId, [FromHeader] bool isActive = false)
        {
            try
            {
                var clientIdClaim = User.FindFirst("ClientId")?.Value;
                if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _teamService.ToggleTeamStatusAsync(teamId, clientId, isActive);

                try
                {
                    string message = ((dynamic)result)?.Message?.ToString() ??
                        (isActive ? "Team activated successfully" : "Team deactivated successfully");
                    return this.ApiSuccess((object)result, message);
                }
                catch
                {
                    string defaultMessage = isActive ? "Team activated successfully" : "Team deactivated successfully";
                    return this.ApiSuccess((object)result, defaultMessage);
                }
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to toggle team status");
            }
        }

        #endregion
    }
}