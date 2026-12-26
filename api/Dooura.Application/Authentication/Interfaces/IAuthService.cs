using Dooura.Application.Authentication.DTOs;

namespace Dooura.Application.Authentication.Interfaces
{
    public interface IAuthService
    {
        Task<LoginResponse?> LoginAsync(LoginRequest request, long? clientId);
        Task<bool> ValidateTokenAsync(string token);
    }

    public interface IJwtTokenService
    {
        string GenerateAccessToken(UserInfo user);
        bool ValidateToken(string token);
        UserInfo? GetUserFromToken(string token);
        long GetClientIdFromToken(string token);
        string? GetEmailFromToken(string token);
        string? GetUserIdFromToken(string token);
    }
}