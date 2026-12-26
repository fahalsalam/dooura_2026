using Dooura.Application.Common.Models;
using Dooura.Application.Files.DTOs;

namespace Dooura.Application.Files.Interfaces
{
    /// <summary>
    /// The single choke point for file uploads. Enforces the per-scope size and
    /// MIME policy, sanitises the filename, stores the bytes via
    /// IFileStorageService and writes the mtbl_Files row — in that order — so a
    /// new upload surface can never skip a rule by accident.
    /// </summary>
    public interface IFileService
    {
        /// <summary>Store one file and record it. Throws on policy violations.</summary>
        Task<FileRecordDto> UploadAsync(
            Stream content,
            string originalName,
            string contentType,
            long sizeBytes,
            FileScope scope,
            long? entityId,
            long clientId,
            long? uploadedByUserId,
            CancellationToken ct);

        /// <summary>Files for one scope, optionally narrowed to one owning entity.</summary>
        Task<List<FileRecordDto>> ListAsync(
            long clientId, FileScope scope, long? entityId, CancellationToken ct);

        /// <summary>One file by id, or null when missing/deleted for this tenant.</summary>
        Task<FileRecordDto?> GetAsync(long clientId, long fileId, CancellationToken ct);

        /// <summary>
        /// Best-effort blob delete, then soft-delete the metadata row. The row is
        /// removed even if the blob delete fails, so the file leaves the API.
        /// </summary>
        Task DeleteAsync(long clientId, long fileId, CancellationToken ct);
    }
}
