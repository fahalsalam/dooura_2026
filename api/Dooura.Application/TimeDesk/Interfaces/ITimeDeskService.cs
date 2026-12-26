using Dooura.Application.TimeDesk.DTOs;

namespace Dooura.Application.TimeDesk.Interfaces
{
    public interface ITimeDeskService
    {
        Task<WorkSessionResponse?> StartSessionAsync(StartWorkSessionRequest request, long clientId);
        Task<WorkSessionResponse?> EndSessionAsync(EndWorkSessionRequest request, long clientId);
        Task<WorkSessionResponse?> GetCurrentSessionAsyncBySessionId(long sessionId, long clientId);

        /// <summary>SP_MyWorkSession — the open session of one employee, one row per break. Empty when not checked in.</summary>
        Task<List<dynamic>> GetMySessionAsync(long clientId, long userId);
    }
}
