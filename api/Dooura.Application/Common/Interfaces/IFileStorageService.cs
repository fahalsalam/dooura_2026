namespace Dooura.Application.Common.Interfaces
{
    /// <summary>
    /// Infrastructure-agnostic facade for file storage. The R2 adapter talks to
    /// Cloudflare R2 directly; a local-disk adapter lets a fresh checkout
    /// boot with no credentials. Nothing above this interface knows which is in
    /// play — the choice is `Storage:Provider` in config.
    /// </summary>
    public interface IFileStorageService
    {
        /// <summary>
        /// Persists the stream and returns the path/URL to store. The CALLER
        /// sanitises the filename and enforces size + MIME caps.
        /// </summary>
        Task<StorageWriteResult> UploadAsync(
            Stream content, string blobPath, string contentType, CancellationToken ct);

        /// <summary>
        /// A URL the browser can hit directly, so the storage key never reaches
        /// the frontend. R2 URLs are public, so <paramref name="validFor"/> is
        /// ignored there — see R2FileStorageService.
        /// </summary>
        Task<string> GetReadUrlAsync(string blobPath, TimeSpan validFor, CancellationToken ct);

        /// <summary>Hard-delete the stored bytes. The caller updates metadata separately.</summary>
        Task DeleteAsync(string blobPath, CancellationToken ct);
    }

    /// <summary>What the storage layer hands back after a successful write.</summary>
    public record StorageWriteResult(string BlobPath, long SizeBytes);
}
