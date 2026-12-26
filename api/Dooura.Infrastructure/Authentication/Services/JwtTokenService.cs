using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Dooura.Core.Common.Options;
using Dooura.Application.Authentication.DTOs;
using Dooura.Application.Authentication.Interfaces;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Dooura.Infrastructure.Authentication.Services
{
    public class JwtTokenService : IJwtTokenService
    {
        private readonly JwtOptions _jwtOptions;
        private readonly SymmetricSecurityKey _key;

        public JwtTokenService(IOptions<JwtOptions> jwtOptions)
        {
            _jwtOptions = jwtOptions.Value;
            _key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwtOptions.Secret ?? string.Empty));
        }

        public string GenerateAccessToken(UserInfo user)
        {
            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, user.UserId.ToString()),
                new(ClaimTypes.Name, user.UserName),
                new(ClaimTypes.Email, user.Email),
                new(ClaimTypes.Role, user.Role),
                new("RoleId", user.RoleId.ToString()),
                new("ClientId", user.ClientId.ToString()),
                new("UserId", user.UserId.ToString()),
                new("UserName", user.UserName),
                new("UserDetails", user.UserDetails != null ? System.Text.Json.JsonSerializer.Serialize(user.UserDetails) : string.Empty),
                new("HourlyRate", user.HourlyRate.ToString()),
                new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
                new(JwtRegisteredClaimNames.Iat, DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString(), ClaimValueTypes.Integer64)
            };

            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(claims),
                Expires = DateTime.UtcNow.AddMinutes(_jwtOptions.ExpiryMinutes),
                SigningCredentials = new SigningCredentials(_key, SecurityAlgorithms.HmacSha256),
                Issuer = _jwtOptions.Issuer,
                Audience = _jwtOptions.Audience
            };

            var tokenHandler = new JwtSecurityTokenHandler();
            var token = tokenHandler.CreateToken(tokenDescriptor);

            return tokenHandler.WriteToken(token);
        }

        public string GenerateRefreshToken()
        {
            var randomNumber = new byte[64];
            using var rng = RandomNumberGenerator.Create();
            rng.GetBytes(randomNumber);
            return Convert.ToBase64String(randomNumber);
        }

        public bool ValidateToken(string token)
        {
            try
            {
                var tokenHandler = new JwtSecurityTokenHandler();
                var validationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = _key,
                    ValidateIssuer = true,
                    ValidIssuer = _jwtOptions.Issuer,
                    ValidateAudience = true,
                    ValidAudience = _jwtOptions.Audience,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.Zero
                };

                tokenHandler.ValidateToken(token, validationParameters, out _);
                return true;
            }
            catch
            {
                return false;
            }
        }

        public UserInfo? GetUserFromToken(string token)
        {
            try
            {
                var tokenHandler = new JwtSecurityTokenHandler();
                var jwt = tokenHandler.ReadJwtToken(token);

                return new UserInfo
                {
                    UserId = int.Parse(jwt.Claims.FirstOrDefault(c => c.Type == ClaimTypes.NameIdentifier)?.Value ?? "0"),
                    UserName = jwt.Claims.FirstOrDefault(c => c.Type == ClaimTypes.Name)?.Value ?? string.Empty,
                    Email = jwt.Claims.FirstOrDefault(c => c.Type == ClaimTypes.Email)?.Value ?? string.Empty,
                    Role = jwt.Claims.FirstOrDefault(c => c.Type == ClaimTypes.Role)?.Value ?? string.Empty,
                    RoleId = int.Parse(jwt.Claims.FirstOrDefault(c => c.Type == "RoleId")?.Value ?? "0"),
                    ClientId = long.Parse(jwt.Claims.FirstOrDefault(c => c.Type == "ClientId")?.Value ?? "0"),
                    UserDetails = ParseUserDetailsClaim(jwt.Claims.FirstOrDefault(c => c.Type == "UserDetails")?.Value),
                    HourlyRate = decimal.Parse(jwt.Claims.FirstOrDefault(c => c.Type == "HourlyRate")?.Value ?? "0")
                };
            }
            catch
            {
                return null;
            }
        }

        public long GetClientIdFromToken(string token)
        {
            try
            {
                var tokenHandler = new JwtSecurityTokenHandler();
                var jwt = tokenHandler.ReadJwtToken(token);
                
                var clientIdClaim = jwt.Claims.FirstOrDefault(c => c.Type == "ClientId")?.Value;
                return long.Parse(clientIdClaim ?? "0");
            }
            catch
            {
                return 0;
            }
        }

        public string? GetEmailFromToken(string token)
        {
            try
            {
                var tokenHandler = new JwtSecurityTokenHandler();
                var jwt = tokenHandler.ReadJwtToken(token);
                
                return jwt.Claims.FirstOrDefault(c => c.Type == ClaimTypes.Email)?.Value;
            }
            catch
            {
                return null;
            }
        }

        public string? GetUserIdFromToken(string token)
        {
            try
            {
                var tokenHandler = new JwtSecurityTokenHandler();
                var jwt = tokenHandler.ReadJwtToken(token);
                
                return jwt.Claims.FirstOrDefault(c => c.Type == "UserId")?.Value;
            }
            catch
            {
                return null;
            }
        }

        private static object? ParseUserDetailsClaim(string? value)
        {
            if (string.IsNullOrWhiteSpace(value)) return null;
            try
            {
                return System.Text.Json.JsonSerializer.Deserialize<object>(value);
            }
            catch
            {
                return null;
            }
        }
    }
}