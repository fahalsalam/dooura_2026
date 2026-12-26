using Dooura.API.Hubs;
using Dooura.Application.Notifications.Interfaces;
using Microsoft.AspNetCore.SignalR;

namespace Dooura.API.Services
{
    public class NotificationPushService : INotificationPushService
    {
        private readonly INotificationService _notificationService;
        private readonly IHubContext<NotificationHub> _hubContext;

        public NotificationPushService(
            INotificationService notificationService,
            IHubContext<NotificationHub> hubContext)
        {
            _notificationService = notificationService;
            _hubContext = hubContext;
        }

        public async Task PushNotificationsToUsersAsync(long clientId, IEnumerable<int> userIds)
        {
            foreach (var userId in userIds.Where(static u => u > 0).Distinct())
            {
                try
                {
                    var rows = await _notificationService.GetNotificationsAsync(clientId, userId, null);
                    await _hubContext.Clients.Group(NotificationHub.BuildGroupName(clientId, userId))
                        .SendAsync("notificationsUpdated", rows);
                }
                catch
                {
                    // Do not fail API operation if SignalR push fails.
                }
            }
        }
    }
}
