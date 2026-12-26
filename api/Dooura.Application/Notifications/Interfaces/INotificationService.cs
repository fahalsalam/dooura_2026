namespace Dooura.Application.Notifications.Interfaces
{
    public interface INotificationService
    {
        Task<List<dynamic>> GetNotificationsAsync(long clientId, int userId, bool? isRead = null);
        Task<dynamic?> MarkNotificationReadAsync(long clientId, int userId, long notificationId);
        Task<dynamic?> MarkAllNotificationsReadAsync(long clientId, int userId);
        Task<dynamic?> DeleteNotificationAsync(long clientId, int userId, long notificationId);
    }
}
