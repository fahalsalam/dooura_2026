using Dooura.Application.Common.Interfaces;
using Microsoft.Extensions.Options;

namespace Dooura.Infrastructure.Storage
{
    /// <summary>
    /// Private files on local disk, in a folder OUTSIDE the one served at /files.
    /// </summary>
    public sealed class LocalPrivateFileStore : IPrivateFileStore
    {
        private readonly string _root;

        public LocalPrivateFileStore(IOptions<LocalDiskStorageOptions> options)
        {
            var publicRoot = FullPath(options.Value.RootPath);
            _root = string.IsNullOrWhiteSpace(options.Value.PrivateRootPath)
                ? publicRoot + "_private"
                : FullPath(options.Value.PrivateRootPath);

            if ((_root + Path.DirectorySeparatorChar).StartsWith(publicRoot + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("LocalStorage:PrivateRootPath must be outside LocalStorage:RootPath, which is served publicly.");
        }

        public async Task<string> SaveAsync(long clientId, string folder, string extension, Stream content, string contentType, CancellationToken ct)
        {
            var key = PrivateFileReference.NewKey(clientId, folder, extension);
            var path = Path.Combine(_root, key);
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            await using (var file = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                await content.CopyToAsync(file, ct);
            return PrivateFileReference.Prefix + key;
        }

        public Task<Stream?> OpenReadAsync(long clientId, string reference, CancellationToken ct)
        {
            var key = PrivateFileReference.KeyFor(clientId, reference);
            if (key is null) return Task.FromResult<Stream?>(null);
            var path = Path.Combine(_root, key);
            return Task.FromResult<Stream?>(File.Exists(path)
                ? new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read)
                : null);
        }

        private static string FullPath(string path) =>
            Path.TrimEndingDirectorySeparator(Path.GetFullPath(
                Path.IsPathRooted(path) ? path : Path.Combine(AppContext.BaseDirectory, path)));
    }
}
