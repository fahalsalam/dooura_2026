using Dooura.Application.Common.Models;

namespace Dooura.Application.Files.DTOs
{
    /// <summary>What the API returns for one stored file.</summary>
    public class FileRecordDto
    {
        public long FileId { get; set; }
        /// <summary>Ready-to-use read URL (an &lt;img src&gt; or download link).</summary>
        public string ReadUrl { get; set; } = string.Empty;
        public string OriginalName { get; set; } = string.Empty;
        public string ContentType { get; set; } = string.Empty;
        public long SizeBytes { get; set; }
        public FileScope Scope { get; set; }
        public FileCategory Category { get; set; }
        public long? EntityId { get; set; }
        public long? UploadedByUserId { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    /// <summary>
    /// Everything the upload needs that isn't the byte stream itself. The
    /// controller streams the body straight through — the file is never
    /// buffered into memory or into a DTO.
    /// </summary>
    public class UploadFileRequest
    {
        public FileScope Scope { get; set; }
        public long? EntityId { get; set; }
    }
}
