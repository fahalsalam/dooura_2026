using System.Data.SqlClient;
using Dooura.Core.Common.Options;
using Dooura.Application.Authentication.DTOs;
using Dooura.Application.Authentication.Interfaces;
using Dooura.Application.Common.Interfaces;
using Dooura.Infrastructure.Common.Data;
using Dooura.Infrastructure.UserMaster;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Logging;

namespace Dooura.Infrastructure.Authentication.Services
{
    public class AuthService : IAuthService
    {
        private readonly ITenantService _tenantService;
        private readonly IJwtTokenService _jwtTokenService;
        private readonly string _defaultConnectionString;
        private readonly ILogger<AuthService> _logger;

        public AuthService(
            ITenantService tenantService,
            IJwtTokenService jwtTokenService,
            IOptions<MultiTenantOptions> options,
            ILogger<AuthService> logger)
        {
            _tenantService = tenantService;
            _jwtTokenService = jwtTokenService;
            _defaultConnectionString = options.Value.DefaultConnectionString;
            _logger = logger;
        }

        public async Task<LoginResponse?> LoginAsync(LoginRequest request, long? clientId)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(request.PortalUserEmail) || string.IsNullOrWhiteSpace(request.PortalPassword))
                {
                    _logger.LogWarning("Login attempt with missing portalUserEmail or portalPassword for ClientID: {ClientId}", clientId);
                    return null;
                }

                var connectionString = _defaultConnectionString;
                await using var connection = new SqlConnection(connectionString);

                var parameters = new[]
                {
                    SqlStoredProcedure.InParam("@Flag", 100),
                    SqlStoredProcedure.InParam("@ClientID", clientId),
                    SqlStoredProcedure.InParam("@PortalUserEmail", request.PortalUserEmail),
                    SqlStoredProcedure.InParam("@PortalPassword", request.PortalPassword)
                };

                var spResult = await SqlStoredProcedure.ExecuteQuerySingleAsync<SPAuthResult>(connection, "[dbo].[SP_Authentication]", parameters);

                if (spResult == null)
                {
                    _logger.LogWarning("Login failed - Invalid credentials for: {PortalUserEmail}, ClientID: {ClientId}", request.PortalUserEmail, clientId);
                    return null;
                }

                return BuildLoginResponse(spResult);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during login for ClientID: {ClientId}", clientId);
                throw;
            }
        }

        private LoginResponse BuildLoginResponse(SPAuthResult spResult)
        {
            var userInfo = new UserInfo
            {
                ClientId = spResult.ClientID,
                UserId = spResult.UserId,
                UserName = spResult.UserName,
                Email = spResult.Email,
                HourlyRate = spResult.HourlyRate,
                UserDetails = ParseUserDetails(UserDetailsPrivacy.WithoutPassword(spResult.UserDetailsJson)),
                Role = spResult.Role,
                RoleId = spResult.RoleId
            };

            var token = _jwtTokenService.GenerateAccessToken(userInfo);

            _logger.LogInformation("Successful login for user: {Email}, ClientID: {ClientId}", userInfo.Email, spResult.ClientID);

            return new LoginResponse
            {
                Token = token,
                User = userInfo
            };
        }

        public async Task<LoginResponse?> RefreshTokenAsync(RefreshTokenRequest request)
        {
            // For refresh tokens, we need to validate the refresh token
            // This would require additional stored procedure logic
            await Task.CompletedTask;
            return null; // TODO: Implement if refresh tokens are needed
        }

        public async Task<bool> ValidateTokenAsync(string token)
        {
            await Task.CompletedTask; // Placeholder for async compatibility

            try
            {
                return _jwtTokenService.ValidateToken(token);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error validating token");
                return false;
            }
        }

        public async Task<bool> RevokeTokenAsync(string refreshToken)
        {
            // Token revocation logic would require database storage
            await Task.CompletedTask;
            return true; // TODO: Implement if token revocation is needed
        }

        private static object? ParseUserDetails(string? json)
        {
            if (string.IsNullOrWhiteSpace(json)) return null;
            try
            {
                return System.Text.Json.JsonSerializer.Deserialize<object>(json);
            }
            catch
            {
                return null;
            }
        }
    }
}
