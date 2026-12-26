using System.Data.SqlClient;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.Notifications.Interfaces;
using Dooura.Infrastructure.Common.Data;

namespace Dooura.Infrastructure.Notifications.Services
{
    public class NotificationService : INotificationService
    {
        private readonly ITenantService _tenantService;

        public NotificationService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        public async Task<List<dynamic>> GetNotificationsAsync(long clientId, int userId, bool? isRead = null)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 1200),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserID", userId),
                SqlStoredProcedure.InParam("@IsRead", isRead.HasValue ? isRead.Value : DBNull.Value)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_Notification]", parameters);
        }

        public async Task<dynamic?> MarkNotificationReadAsync(long clientId, int userId, long notificationId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 1201),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserID", userId),
                SqlStoredProcedure.InParam("@NotificationId", notificationId)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Notification]", parameters);
        }

        public async Task<dynamic?> MarkAllNotificationsReadAsync(long clientId, int userId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 1202),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserID", userId)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Notification]", parameters);
        }

        public async Task<dynamic?> DeleteNotificationAsync(long clientId, int userId, long notificationId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 1203),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserID", userId),
                SqlStoredProcedure.InParam("@NotificationId", notificationId)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_Notification]", parameters);
        }
    }
}
