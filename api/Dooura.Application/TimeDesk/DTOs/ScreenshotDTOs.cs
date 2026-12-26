using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace Dooura.Application.TimeDesk.DTOs
{
    public class UploadScreenshotRequest
    {
        [Required]
        public long UserId { get; set; }
        [Required]
        public long SessionId { get; set; }
        [Required]
        public string EmpName { get; set; } = string.Empty;
        [Required]
        public IFormFile File { get; set; } = null!;
        public DateTime? CaptureTime { get; set; }
        public DateTime? UploadTime { get; set; }
    }

    public class ScreenshotLogResponse
    {
        public long ScreenshotId { get; set; }
        public long UserId { get; set; }
        public long SessionId { get; set; }
        public string FileName { get; set; } = string.Empty;
        public string BlobUrl { get; set; } = string.Empty;
        public long FileSize { get; set; }
        public DateTime CaptureTime { get; set; }
        public DateTime? UploadTime { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class PaginatedScreenshotResponse
    {
        public List<ScreenshotLogResponse> Screenshots { get; set; } = new();
        public int TotalCount { get; set; }
        public int PageNumber { get; set; }
        public int PageSize { get; set; }
        public int TotalPages => (int)Math.Ceiling((double)TotalCount / PageSize);
    }
}
