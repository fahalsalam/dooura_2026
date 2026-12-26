using System.Security.Claims;
using Dooura.Application.Notifications.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Dooura.API.Hubs
{
    [Authorize]
    public class NotificationHub : Hub
    {
        private readonly INotificationService _notificationService;

        public NotificationHub(INotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        public async Task JoinMyNotifications()
        {
            if (!TryGetClientId(out var clientId) || !TryGetUserId(out var userId))
            {
                return;
            }

            await Groups.AddToGroupAsync(Context.ConnectionId, BuildGroupName(clientId, userId));
        }

        public async Task<List<dynamic>> GetNotifications(bool? isRead = null)
        {
            if (!TryGetClientId(out var clientId) || !TryGetUserId(out var userId))
            {
                return new List<dynamic>();
            }

            return await _notificationService.GetNotificationsAsync(clientId, userId, isRead);
        }

        public static string BuildGroupName(long clientId, int userId) => $"notifications:{clientId}:{userId}";

        private bool TryGetClientId(out long clientId)
        {
            clientId = 0;
            var claim = Context.User?.FindFirst("ClientId")?.Value;
            return !string.IsNullOrWhiteSpace(claim) && long.TryParse(claim, out clientId);
        }

        private bool TryGetUserId(out int userId)
        {
            userId = 0;
            var claim = Context.User?.FindFirst("UserId")?.Value
                        ?? Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            return !string.IsNullOrWhiteSpace(claim) && int.TryParse(claim, out userId);
        }
    }
}
