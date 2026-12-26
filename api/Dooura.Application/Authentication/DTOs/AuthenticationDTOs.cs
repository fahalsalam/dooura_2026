using System.Text.Json.Serialization;

namespace Dooura.Application.Authentication.DTOs
{
    public class LoginRequest
    {
        public string PortalUserEmail { get; set; } = string.Empty;
        public string PortalPassword { get; set; } = string.Empty;
    }

    public class LoginResponse
    {
        public string Token { get; set; } = string.Empty;
        public DateTime ExpiresAt { get; set; }
        public UserInfo User { get; set; } = new();
    }

    public class UserInfo
    {
        [JsonPropertyName("clientId")]
        public long ClientId { get; set; }
        
        [JsonPropertyName("userId")]
        public int UserId { get; set; }
        
        [JsonPropertyName("userName")]
        public string UserName { get; set; } = string.Empty;
        
        [JsonPropertyName("email")]
        public string Email { get; set; } = string.Empty;
        
        [JsonPropertyName("hourlyRate")]
        public decimal HourlyRate { get; set; }
        
        [JsonPropertyName("userDetails")]
        public object? UserDetails { get; set; }
        
        [JsonPropertyName("role")]
        public string Role { get; set; } = string.Empty;

        [JsonPropertyName("roleId")]
        public int RoleId { get; set; }
    }

    public class RefreshTokenRequest
    {
        public string Token { get; set; } = string.Empty;
        public string RefreshToken { get; set; } = string.Empty;
    }

    // Internal DTO for SP results
    public class SPAuthResult
    {
        public long ClientID { get; set; }
        public int UserId { get; set; }
        public string UserName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public decimal HourlyRate { get; set; }
        public string? UserDetailsJson { get; set; }
        public string Role { get; set; } = string.Empty;
        public int RoleId { get; set; }
    }

    public class CreateRoleRequest
    {
        public string RoleName { get; set; } = string.Empty;
        public bool? IsActive { get; set; }
        public object? DetailsJson { get; set; }
    }

    public class UpdateRoleRequest
    {
        public string? RoleName { get; set; }
        public bool? IsActive { get; set; }
        public object? DetailsJson { get; set; }
    }

    public class RoleMasterRow
    {
        public int RoleId { get; set; }
        public string RoleName { get; set; } = string.Empty;
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public string? DetailsJson { get; set; }
    }

    public class RoleMutationResult
    {
        public int RoleId { get; set; }
        public string? Message { get; set; }
    }
}
