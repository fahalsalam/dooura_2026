namespace Dooura.Application.Notifications.Interfaces
{
    public interface INotificationPushService
    {
        Task PushNotificationsToUsersAsync(long clientId, IEnumerable<int> userIds);
    }
}
