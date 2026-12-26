using Dooura.Application.Authentication.DTOs;
using Dooura.Application.Authentication.Interfaces;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.EmployeeDashboard.Interfaces;
using Dooura.API.Common.Extensions;
using Dooura.API.Common.Security;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using System.Collections.Generic;

namespace Dooura.API.Controllers
{
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/auth")]
    public class AuthController : ControllerBase
    {
        #region Fields and Constructor

        private readonly IAuthService _authService;
        private readonly ITenantService _tenantService;
        private readonly IEmployeeDashboardService _employeeDashboardService;

        public AuthController(
            IAuthService authService,
            ITenantService tenantService,
            IEmployeeDashboardService employeeDashboardService)
        {
            _authService = authService;
            _tenantService = tenantService;
            _employeeDashboardService = employeeDashboardService;
        }

        #endregion

        #region Authentication Endpoints
        
        /// <summary>
        /// Login using PortalUserEmail and PortalPassword (stored in UserDetailsJson).
        /// The company is taken from the X-Client-Id header / ?clientId= when sent;
        /// otherwise it is found from the portal email.
        /// </summary>
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            try
            {
                if (string.IsNullOrEmpty(request.PortalUserEmail) || string.IsNullOrEmpty(request.PortalPassword))
                {
                    return this.ApiBadRequest("Portal credentials are required",
                        new List<string> { "portalUserEmail and portalPassword cannot be empty" });
                }

                var clientId = GetClientIdFromRequest();
                var loginResponse = await _authService.LoginAsync(request, clientId);

                if (loginResponse == null)
                {
                    return this.ApiUnauthorized("Invalid portal email or password");
                }

                var tenantContext = await _tenantService.GetTenantContextAsync(loginResponse.User.ClientId);
                _tenantService.SetCurrentTenant(tenantContext);

                var response = new
                {
                    token = loginResponse.Token,
                    user = loginResponse.User,
                    tenant = new
                    {
                        clientId = tenantContext.ClientId,
                        name = tenantContext.TenantName,
                        isValid = tenantContext.IsValid
                    }
                };

                return this.ApiSuccess(response, "Login successful");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Login failed");
            }
        } 
         
        [HttpPost("refresh")]
        public async Task<IActionResult> RefreshToken([FromBody] RefreshTokenRequest request)
        {
            await Task.CompletedTask; // Placeholder for async compatibility

            return this.ApiBadRequest("Token refresh feature is not implemented yet. Please login again to get a new token.");
        }

         
        [HttpPost("logout")]
        [Authorize]
        public async Task<IActionResult> Logout([FromBody] RefreshTokenRequest request)
        {
            await Task.CompletedTask; // Placeholder for async compatibility
            
            return this.ApiSuccess("Logout successful. JWT tokens are stateless and will expire naturally.");
        }

        #endregion

        #region Token Validation 
         
        [HttpPost("validate")]
        [Authorize]
        public async Task<IActionResult> ValidateToken()
        {
            try
            {
                var token = HttpContext.Request.Headers["Authorization"]
                    .FirstOrDefault()?.Split(" ").Last();

                if (string.IsNullOrEmpty(token))
                {
                    return this.ApiBadRequest("Authorization token is required");
                }

                var isValid = await _authService.ValidateTokenAsync(token);
                var tenantContext = await _tenantService.GetCurrentTenantContextAsync();
                
                var result = new
                {
                    isValid,
                    user = User.Identity?.Name,
                    tenant = new
                    {
                        clientId = tenantContext.ClientId,
                        name = tenantContext.TenantName,
                        isResolved = tenantContext.IsValid
                    }
                };

                return this.ApiSuccess(result, 
                    isValid ? "Token is valid" : "Token is invalid");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Token validation failed");
            }
        }

        [HttpGet("me")]
        [Authorize]
        public async Task<IActionResult> GetCurrentUser()
        {
            try
            {
                var tenantContext = await _tenantService.GetCurrentTenantContextAsync();

                string? Claim(string t) => User.FindFirst(t)?.Value;
                int ClaimInt(string t) => int.TryParse(User.FindFirst(t)?.Value, out var v) ? v : 0;

                // Return the SAME user shape as the login response so a
                // client can rebuild the full user from the
                // native token's claims (roleId, hourlyRate, clientId — all present).
                var userInfo = new
                {
                    user = new
                    {
                        userId    = ClaimInt(System.Security.Claims.ClaimTypes.NameIdentifier),
                        clientId  = long.TryParse(Claim("ClientId"), out var cid) ? cid : 0,
                        userName  = Claim("UserName") ?? Claim(System.Security.Claims.ClaimTypes.Name) ?? "",
                        name      = Claim(System.Security.Claims.ClaimTypes.Name),
                        email     = Claim(System.Security.Claims.ClaimTypes.Email) ?? "",
                        role      = Claim(System.Security.Claims.ClaimTypes.Role) ?? "",
                        roleId    = ClaimInt("RoleId"),
                        hourlyRate = decimal.TryParse(Claim("HourlyRate"), out var hr) ? hr : 0m,
                        skills    = (string?)null,
                        publicId  = Claim("UserId")
                    },
                    tenant = new
                    {
                        clientId = tenantContext.ClientId,
                        name = tenantContext.TenantName,
                        isValid = tenantContext.IsValid
                    }
                };

                return this.ApiSuccess(userInfo, "Current user information retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to get current user information");
            }
        }

        #endregion

        #region Roles Master (SP_AdminSystemDashboard 910–913, mtbl_RolesMaster)

        [HttpGet("roles")]
        [Authorize]
        public async Task<IActionResult> GetRoles([FromQuery] int? roleId, CancellationToken cancellationToken)
        {
            try
            {
                if (!TryGetClientIdFromClaims(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var roles = await _employeeDashboardService.GetRolesAsync(clientId, roleId, cancellationToken);
                return this.ApiSuccess(roles, "Roles retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Invalid tenant", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to load roles");
            }
        }

        [HttpPost("roles")]
        [Authorize]
        [RequireCompanyAdmin(Message = "Only a company admin can change roles.")]
        public async Task<IActionResult> CreateRole([FromBody] CreateRoleRequest request, CancellationToken cancellationToken)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(request.RoleName))
                {
                    return this.ApiBadRequest("Validation failed",
                        new List<string> { "roleName is required." });
                }

                if (!TryGetClientIdFromClaims(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _employeeDashboardService.CreateRoleAsync(request, clientId, cancellationToken);
                if (result == null)
                {
                    return this.ApiBadRequest("Create role failed", new List<string> { "No row returned from SP_AdminSystemDashboard." });
                }

                return this.ApiCreated(result, "Role created successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Invalid tenant", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create role");
            }
        }

        [HttpPut("roles/{roleId:int}")]
        [Authorize]
        [RequireCompanyAdmin(Message = "Only a company admin can change roles.")]
        public async Task<IActionResult> UpdateRole([FromRoute] int roleId, [FromBody] UpdateRoleRequest request, CancellationToken cancellationToken)
        {
            try
            {
                if (!TryGetClientIdFromClaims(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _employeeDashboardService.UpdateRoleAsync(roleId, request, clientId, cancellationToken);
                if (result == null)
                {
                    return this.ApiBadRequest("Update role failed", new List<string> { "No row returned from SP_AdminSystemDashboard." });
                }

                return this.ApiSuccess(result, "Role updated successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Invalid tenant", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update role");
            }
        }

        [HttpDelete("roles/{roleId:int}")]
        [Authorize]
        [RequireCompanyAdmin(Message = "Only a company admin can change roles.")]
        public async Task<IActionResult> DeleteRole([FromRoute] int roleId, [FromQuery] bool? isActive, CancellationToken cancellationToken)
        {
            try
            {
                if (!TryGetClientIdFromClaims(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _employeeDashboardService.DeleteRoleAsync(roleId, clientId, isActive, cancellationToken);
                if (result == null)
                {
                    return this.ApiBadRequest("Delete role failed", new List<string> { "No row returned from SP_AdminSystemDashboard." });
                }

                return this.ApiSuccess(result, "Role deleted successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Invalid tenant", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to delete role");
            }
        }

        #endregion

        #region Private Helper Methods

        private static bool TryGetClientIdFromClaims(System.Security.Claims.ClaimsPrincipal user, out long clientId)
        {
            clientId = 0;
            var clientIdClaim = user.FindFirst("ClientId")?.Value;
            return !string.IsNullOrEmpty(clientIdClaim) && long.TryParse(clientIdClaim, out clientId);
        }

        private bool TryGetClientIdFromClaims(out long clientId) =>
            TryGetClientIdFromClaims(User, out clientId);

        private long? GetClientIdFromRequest()
        {
            // Try to get ClientID from X-Client-Id header
            if (Request.Headers.TryGetValue("X-Client-Id", out var headerValue))
            {
                if (long.TryParse(headerValue.FirstOrDefault(), out var clientIdFromHeader))
                {
                    return clientIdFromHeader;
                }
            }

            // Try to get ClientID from clientId query parameter
            if (Request.Query.TryGetValue("clientId", out var queryValue))
            {
                if (long.TryParse(queryValue.FirstOrDefault(), out var clientIdFromQuery))
                {
                    return clientIdFromQuery;
                }
            }

            // No company given — SP_Authentication resolves it from the portal email.
            return null;
        }

        #endregion
    }
}