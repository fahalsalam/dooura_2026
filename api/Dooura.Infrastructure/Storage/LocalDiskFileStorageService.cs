using Microsoft.Extensions.Options;
using Dooura.Application.Common.Interfaces;

namespace Dooura.Infrastructure.Storage
{
    /// <summary>
    /// Writes files to the local filesystem. This is the DEFAULT provider so a
    /// fresh checkout boots and uploads work with zero credentials — no R2 keys,
    /// no cloud account. Switch to R2 with <c>Storage:Provider = "R2"</c>.
    ///
    /// Not intended for production behind more than one server instance: the
    /// files live on whichever machine handled the upload.
    /// </summary>
    public class LocalDiskFileStorageService : IFileStorageService
    {
        private readonly LocalDiskStorageOptions _options;

        public LocalDiskFileStorageService(IOptions<LocalDiskStorageOptions> options)
        {
            _options = options.Value;
        }

        public async Task<StorageWriteResult> UploadAsync(
            Stream content, string blobPath, string contentType, CancellationToken ct)
        {
            var relative = Normalise(blobPath);
            var full = Path.Combine(Root, relative);

            // blobPath is built by the file service from a sanitised filename, but
            // verify the resolved path stays inside the root anyway — defence in
            // depth against a traversal slipping through.
            var rootFull = Path.GetFullPath(Root);
            var targetFull = Path.GetFullPath(full);
            if (!targetFull.StartsWith(rootFull, StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("Resolved file path escapes the storage root.");

            Directory.CreateDirectory(Path.GetDirectoryName(targetFull)!);

            await using (var fs = new FileStream(targetFull, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                await content.CopyToAsync(fs, ct);
            }

            var size = new FileInfo(targetFull).Length;
            // Store the RELATIVE path; the public URL is derived on read so the
            // host can change without rewriting stored rows.
            return new StorageWriteResult(relative, size);
        }

        public Task<string> GetReadUrlAsync(string blobPath, TimeSpan validFor, CancellationToken ct)
        {
            var baseUrl = (_options.PublicBaseUrl ?? "").TrimEnd('/');
            var relative = Normalise(blobPath);
            return Task.FromResult(string.IsNullOrEmpty(baseUrl) ? relative : $"{baseUrl}/{relative}");
        }

        public Task DeleteAsync(string blobPath, CancellationToken ct)
        {
            var full = Path.Combine(Root, Normalise(blobPath));
            if (File.Exists(full)) File.Delete(full);
            return Task.CompletedTask;
        }

        private string Root =>
            Path.IsPathRooted(_options.RootPath)
                ? _options.RootPath
                : Path.Combine(AppContext.BaseDirectory, _options.RootPath);

        private static string Normalise(string path) =>
            path.Replace('\\', '/').TrimStart('/');
    }
}
