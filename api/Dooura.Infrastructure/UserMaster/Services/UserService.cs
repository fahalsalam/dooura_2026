using System.Data.SqlClient;
using System.Text.Json;
using Dooura.Application.UserMaster.DTOs;
using Dooura.Application.UserMaster.Interfaces;
using Dooura.Application.Common.Interfaces;
using Dooura.Infrastructure.Common.Data;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace Dooura.Infrastructure.UserMaster.Services
{
    public class UserService : IUserService
    {
        private readonly ITenantService _tenantService;

        public UserService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        /// <summary>Converts UserDetails (e.g. JsonElement from ASP.NET) to JToken so it serializes as proper JSON, not {"ValueKind":3}.</summary>
        private static JToken? ToUserDetailsToken(object? userDetails)
        {
            if (userDetails == null) return null;
            if (userDetails is JsonElement je)
                return JToken.Parse(je.GetRawText());
            if (userDetails is string s && !string.IsNullOrWhiteSpace(s))
                return JToken.Parse(s);
            return JToken.FromObject(userDetails);
        }

        private static int ParseRoleId(int roleId)
        {
            if (roleId <= 0)
                throw new ArgumentException("roleId must be a valid positive integer.");

            return roleId;
        }

        public async Task<CreateUserOutcome> CreateUserAsync(CreateUserRequest request, long clientId)
        {
            try
            {
                // Get tenant context for dynamic connection string
                var tenantContext = await _tenantService.GetTenantContextAsync(clientId);

                if (!tenantContext.IsValid)
                {
                    throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
                }

                await using var connection = new SqlConnection(tenantContext.ConnectionString);
                var parameters = new[]
                {
                    SqlStoredProcedure.InParam("@Flag", 100),
                    SqlStoredProcedure.InParam("@ClientID", clientId),
                    SqlStoredProcedure.InParam("@JsonData", JsonConvert.SerializeObject(new
                    {
                        UserName = request.Name,
                        Email = request.Email,
                        RoleId = ParseRoleId(request.RoleId),
                        HourlyRate = request.HourlyRate,
                        DeviceName = request.DeviceName,
                        PortalUserEmail = request.PortalUserEmail,
                        PortalPassword = request.PortalPassword,
                        UserDetails = ToUserDetailsToken(request.UserDetails)
                    }))
                };

                await connection.OpenAsync();
                await using var cmd = SqlStoredProcedure.CreateCommand(connection, "[dbo].[SP_Masters]", parameters);
                await using var reader = await cmd.ExecuteReaderAsync();
                var row = await SqlStoredProcedure.ReadFirstRowAsDictionaryAsync(reader);
                var newUserId = row == null ? 0 : SqlStoredProcedure.GetInt32(row, "UserID", "UserId");

                return new CreateUserOutcome(newUserId);
            }
            catch (Exception)
            {
                throw;
            }
        }

        /// <summary>All users, without their sign-in passwords.</summary>
        public async Task<List<dynamic>> GetAllUsersAsync(
            long clientId,
            string? employeeName = null,
            string? email = null,
            string? department = null,
            decimal? hourlyRate = null)
        {
            var users = await ReadUsersAsync(clientId, employeeName, email, department, hourlyRate);
            foreach (IDictionary<string, object?> user in users)
                user["userDetailsJson"] = UserDetailsPrivacy.WithoutPassword(user["userDetailsJson"] as string);
            return users;
        }

        /// <summary>Rows as stored, passwords included. Never return these from the API.</summary>
        private async Task<List<dynamic>> ReadUsersAsync(
            long clientId,
            string? employeeName = null,
            string? email = null,
            string? department = null,
            decimal? hourlyRate = null)
        {
            try
            {
                var tenantContext = await _tenantService.GetTenantContextAsync(clientId);

                if (!tenantContext.IsValid)
                {
                    throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
                }

                await using var connection = new SqlConnection(tenantContext.ConnectionString);
                var filterJson = JsonConvert.SerializeObject(new
                {
                    employeeName = string.IsNullOrWhiteSpace(employeeName) ? null : employeeName,
                    email = string.IsNullOrWhiteSpace(email) ? null : email,
                    department = string.IsNullOrWhiteSpace(department) ? null : department,
                    hourlyRate = hourlyRate
                });
                var parameters = new[]
                {
                    SqlStoredProcedure.InParam("@Flag", 101),
                    SqlStoredProcedure.InParam("@ClientID", clientId),
                    SqlStoredProcedure.InParam("@JsonData", filterJson)
                };

                return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_Masters]", parameters);
            }
            catch (Exception)
            {

                throw;
            }
        }

        public async Task<dynamic?> GetUserByIdAsync(int userId, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);

            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 102),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserID", userId)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Masters]", parameters);
        }

        /// <summary>
        /// Saves a user. Only PortalUserEmail and PortalPassword set the sign-in details; blank keeps what
        /// is stored. The procedure replaces the whole details JSON, so the stored values are sent back to it.
        /// </summary>
        public async Task<UpdateUserOutcome> UpdateUserAsync(int userId, UpdateUserRequest request, long clientId)
        {

            try
            {
                var stored = (await ReadUsersAsync(clientId))
                    .Cast<IDictionary<string, object?>>()
                    .FirstOrDefault(u => Convert.ToInt32(u["userId"]) == userId)?["userDetailsJson"] as string;

                var portalEmail = string.IsNullOrWhiteSpace(request.PortalUserEmail)
                    ? UserDetailsPrivacy.ReadString(stored, "portalUserEmail") : request.PortalUserEmail;
                var portalPassword = string.IsNullOrWhiteSpace(request.PortalPassword)
                    ? UserDetailsPrivacy.ReadString(stored, "portalPassword") : request.PortalPassword;

                var details = ToUserDetailsToken(request.UserDetails);
                if (details is JObject sent)
                {
                    UserDetailsPrivacy.RemovePassword(sent);
                    sent.Remove("portalUserEmail");
                }

                var tenantContext = await _tenantService.GetTenantContextAsync(clientId);

                if (!tenantContext.IsValid)
                {
                    throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
                }

                await using var connection = new SqlConnection(tenantContext.ConnectionString);
                var parameters = new[]
                {
                    SqlStoredProcedure.InParam("@Flag", 103),
                    SqlStoredProcedure.InParam("@ClientID", clientId),
                    SqlStoredProcedure.InParam("@UserID", userId),
                    SqlStoredProcedure.InParam("@JsonData", JsonConvert.SerializeObject(new
                    {
                        UserName = request.Name,
                        Email = request.Email,
                        RoleId = ParseRoleId(request.RoleId),
                        HourlyRate = request.HourlyRate,
                        PortalUserEmail = portalEmail,
                        PortalPassword = portalPassword,
                        UserDetails = details
                    }))
                };

                var result = await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Masters]", parameters);

                return new UpdateUserOutcome(userId, result);
            }
            catch (Exception)
            {
                throw;
            }

        }
        public async Task<dynamic> ToggleUserStatusAsync(int userId, long clientId, bool isActive)
        {
            try
            {
                var tenantContext = await _tenantService.GetTenantContextAsync(clientId);

                if (!tenantContext.IsValid)
                {
                    throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
                }

                await using var connection = new SqlConnection(tenantContext.ConnectionString);
                var parameters = new[]
                {
                    SqlStoredProcedure.InParam("@Flag", 104),
                    SqlStoredProcedure.InParam("@ClientID", clientId),
                    SqlStoredProcedure.InParam("@UserID", userId),
                    SqlStoredProcedure.InParam("@IsActive", isActive)
                };

                var result = await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Masters]", parameters);
                return result!;
            }
            catch (Exception)
            {
                throw;
            }


        }
    }
}
