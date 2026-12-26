using Dooura.Application.Analytics.DTOs;

namespace Dooura.Application.Analytics.Interfaces
{
    public interface IAnalyticsService
    {
        /// <summary>
        /// Get realtime activity for a specific device using sp_GetDeviceRealtimeActivity
        /// </summary>
        /// <param name="request">Request containing SystemID and MinutesBack</param>
        /// <param name="clientId">Caller's company (from the JWT). Only devices assigned to an
        /// active employee of this company (mtbl_UsersMaster.DeviceName) can be read.</param>
        /// <returns>Device realtime activity data, or null when the device is not in this company</returns>
        Task<DeviceRealtimeActivityResponse?> GetDeviceRealtimeActivityAsync(GetDeviceRealtimeActivityRequest request, long clientId);
    }
}
