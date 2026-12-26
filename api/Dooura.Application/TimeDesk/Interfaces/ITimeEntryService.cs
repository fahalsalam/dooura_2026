using Dooura.Application.TimeDesk.DTOs;

namespace Dooura.Application.TimeDesk.Interfaces
{
    public interface ITimeEntryService
    {
        Task<TimeEntryResponse?> StartTimeEntryAsync(StartTimeEntryRequest request, long clientId);
        Task<TimeEntryResponse?> EndTimeEntryAsync(EndTimeEntryRequest request, long clientId);
    }
}
