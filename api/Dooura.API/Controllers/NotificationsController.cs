using System.Security.Claims;
using Dooura.API.Common.Extensions;
using Dooura.API.Hubs;
using Dooura.Application.Notifications.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;

namespace Dooura.API.Controllers
{
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/")]
    [Authorize]
    public class NotificationsController : ControllerBase
    {
        private readonly INotificationService _notificationService;
        private readonly IHubContext<NotificationHub> _hubContext;

        public NotificationsController(
            INotificationService notificationService,
            IHubContext<NotificationHub> hubContext)
        {
            _notificationService = notificationService;
            _hubContext = hubContext;
        }

        [HttpGet("getNotifications")]
        public async Task<IActionResult> GetNotifications([FromQuery] bool? isRead = null)
        {
            try
            {
                var userId = TryGetUserId();
                if (!TryGetClientId(out var clientId) || userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId/UserId not found in JWT token." });
                }

                var rows = await _notificationService.GetNotificationsAsync(clientId, userId.Value, isRead);

                // Push latest rows to the user SignalR group.
                await _hubContext.Clients.Group(NotificationHub.BuildGroupName(clientId, userId.Value))
                    .SendAsync("notificationsUpdated", rows);

                return this.ApiSuccess(rows, "Notifications retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve notifications");
            }
        }

        [HttpPut("putNotificationRead")]
        public async Task<IActionResult> MarkNotificationRead([FromQuery] long notificationId)
        {
            try
            {
                if (notificationId <= 0)
                {
                    return this.ApiBadRequest("Invalid request", new List<string> { "notificationId must be positive." });
                }

                var userId = TryGetUserId();
                if (!TryGetClientId(out var clientId) || userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId/UserId not found in JWT token." });
                }

                var result = await _notificationService.MarkNotificationReadAsync(clientId, userId.Value, notificationId);
                var rows = await _notificationService.GetNotificationsAsync(clientId, userId.Value, null);
                await _hubContext.Clients.Group(NotificationHub.BuildGroupName(clientId, userId.Value))
                    .SendAsync("notificationsUpdated", rows);

                return this.ApiSuccess((object?)result, "Notification marked as read");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to mark notification as read");
            }
        }

        [HttpPut("putAllNotificationsRead")]
        public async Task<IActionResult> MarkAllNotificationsRead()
        {
            try
            {
                var userId = TryGetUserId();
                if (!TryGetClientId(out var clientId) || userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId/UserId not found in JWT token." });
                }

                var result = await _notificationService.MarkAllNotificationsReadAsync(clientId, userId.Value);
                var rows = await _notificationService.GetNotificationsAsync(clientId, userId.Value, null);
                await _hubContext.Clients.Group(NotificationHub.BuildGroupName(clientId, userId.Value))
                    .SendAsync("notificationsUpdated", rows);

                return this.ApiSuccess((object?)result, "All notifications marked as read");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to mark all notifications as read");
            }
        }

        [HttpDelete("deleteNotification")]
        public async Task<IActionResult> DeleteNotification([FromQuery] long notificationId)
        {
            try
            {
                if (notificationId <= 0)
                {
                    return this.ApiBadRequest("Invalid request", new List<string> { "notificationId must be positive." });
                }

                var userId = TryGetUserId();
                if (!TryGetClientId(out var clientId) || userId is null or <= 0)
                {
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId/UserId not found in JWT token." });
                }

                var result = await _notificationService.DeleteNotificationAsync(clientId, userId.Value, notificationId);
                var rows = await _notificationService.GetNotificationsAsync(clientId, userId.Value, null);
                await _hubContext.Clients.Group(NotificationHub.BuildGroupName(clientId, userId.Value))
                    .SendAsync("notificationsUpdated", rows);

                return this.ApiSuccess((object?)result, "Notification deleted successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to delete notification");
            }
        }

        private bool TryGetClientId(out long clientId)
        {
            clientId = 0;
            var claim = User.FindFirst("ClientId")?.Value;
            return !string.IsNullOrWhiteSpace(claim) && long.TryParse(claim, out clientId);
        }

        private int? TryGetUserId()
        {
            var claim = User.FindFirst("UserId")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            return int.TryParse(claim, out var userId) ? userId : null;
        }
    }
}
