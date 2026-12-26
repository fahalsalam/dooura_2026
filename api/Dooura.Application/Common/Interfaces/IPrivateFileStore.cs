namespace Dooura.Application.Common.Interfaces
{
    /// <summary>
    /// Storage for files that must never have a public URL (employee screenshots).
    /// Unlike <see cref="IFileStorageService"/> there is no read-URL method: bytes only
    /// leave through an API endpoint that has checked who is asking.
    /// </summary>
    public interface IPrivateFileStore
    {
        /// <summary>Stores the bytes and returns the reference to keep in the database.</summary>
        Task<string> SaveAsync(long clientId, string folder, string extension, Stream content, string contentType, CancellationToken ct);

        /// <summary>Opens a stored file, or null when it is missing or belongs to another tenant. The caller disposes the stream.</summary>
        Task<Stream?> OpenReadAsync(long clientId, string reference, CancellationToken ct);
    }
}
