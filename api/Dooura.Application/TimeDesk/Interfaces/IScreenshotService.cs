using Dooura.Application.TimeDesk.DTOs;

namespace Dooura.Application.TimeDesk.Interfaces
{
    public interface IScreenshotService
    {
        Task<ScreenshotLogResponse?> UploadScreenshotAsync(UploadScreenshotRequest request, long clientId, string blobUrl, long fileSize);
        Task<PaginatedScreenshotResponse> GetScreenshotsByUserAsync(long userId, long clientId, int pageNumber, int pageSize, DateTime? fromDate = null, DateTime? toDate = null);
    }
}
