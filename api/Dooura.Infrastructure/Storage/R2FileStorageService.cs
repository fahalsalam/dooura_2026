using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using Dooura.Application.Common.Interfaces;

namespace Dooura.Infrastructure.Storage
{
    /// <summary>
    /// Adapter for <see cref="IFileStorageService"/> backed by Cloudflare R2, talking
    /// to the bucket directly over R2's S3-compatible API.
    ///
    /// Objects are keyed <c>{clientId}/{blobPath}</c> so each tenant's files sit
    /// under their own prefix. The KEY is what gets stored in mtbl_Files.BlobPath;
    /// the public read URL is derived from <see cref="R2StorageOptions.PublicBaseUrl"/>
    /// on read, so the domain can change without rewriting rows.
    /// </summary>
    public sealed class R2FileStorageService : IFileStorageService, IDisposable
    {
        private readonly R2StorageOptions _options;
        private readonly IHttpContextAccessor _httpContext;
        private readonly Lazy<IAmazonS3> _client;

        public R2FileStorageService(IOptions<R2StorageOptions> options, IHttpContextAccessor httpContext)
        {
            _options = options.Value;
            _httpContext = httpContext;

            // Config is deliberately NOT validated here: throwing from the constructor
            // would take down every endpoint that merely injects this service. The
            // client is built on first real use, where EnsureConfigured() runs.
            _client = new Lazy<IAmazonS3>(() =>
            {
                if (string.IsNullOrWhiteSpace(_options.BucketName))
                    throw new InvalidOperationException("R2 storage is not configured. Missing: R2Storage:BucketName.");
                return CreateClient(_options);
            });
        }

        public async Task<StorageWriteResult> UploadAsync(
            Stream content, string blobPath, string contentType, CancellationToken ct)
        {
            var key = $"{ResolveClientId()}/{Normalise(blobPath)}";

            // The S3 signer needs a known length; buffer non-seekable streams.
            Stream body = content;
            if (!content.CanSeek)
            {
                var buffer = new MemoryStream();
                await content.CopyToAsync(buffer, ct);
                buffer.Position = 0;
                body = buffer;
            }

            try
            {
                var sizeBytes = body.Length - body.Position;

                await _client.Value.PutObjectAsync(new PutObjectRequest
                {
                    BucketName = _options.BucketName,
                    Key = key,
                    InputStream = body,
                    AutoCloseStream = false,
                    ContentType = string.IsNullOrWhiteSpace(contentType) ? "application/octet-stream" : contentType,
                    // R2 does not support streaming SigV4 payload signing.
                    DisablePayloadSigning = true,
                }, ct);

                return new StorageWriteResult(key, sizeBytes);
            }
            finally
            {
                if (!ReferenceEquals(body, content)) await body.DisposeAsync();
            }
        }

        /// <summary>
        /// Public URL for the object. <paramref name="validFor"/> is ignored: the bucket
        /// is served publicly (custom domain / r2.dev), so URLs do not expire — which
        /// matters because screenshot logs store the URL itself.
        /// Rows written by the old file server already hold a full URL; those are
        /// returned unchanged.
        /// </summary>
        public Task<string> GetReadUrlAsync(string blobPath, TimeSpan validFor, CancellationToken ct)
        {
            if (IsAbsoluteUrl(blobPath))
                return Task.FromResult(blobPath);

            if (string.IsNullOrWhiteSpace(_options.PublicBaseUrl))
                throw new InvalidOperationException("R2Storage:PublicBaseUrl is not configured.");

            return Task.FromResult($"{_options.PublicBaseUrl.TrimEnd('/')}/{Normalise(blobPath)}");
        }

        /// <summary>
        /// Delete by object key. Also accepts a full public URL under PublicBaseUrl.
        /// URLs from any other host (files stored by the old file server) cannot be
        /// deleted from here and are skipped. Idempotent: S3 DELETE of a missing key
        /// succeeds.
        /// </summary>
        public async Task DeleteAsync(string blobPath, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(blobPath)) return;

            var key = blobPath;
            if (IsAbsoluteUrl(blobPath))
            {
                var prefix = _options.PublicBaseUrl.TrimEnd('/') + "/";
                if (string.IsNullOrWhiteSpace(_options.PublicBaseUrl) ||
                    !blobPath.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                    return;
                key = blobPath[prefix.Length..];
            }

            await _client.Value.DeleteObjectAsync(new DeleteObjectRequest
            {
                BucketName = _options.BucketName,
                Key = Normalise(key),
            }, ct);
        }

        public void Dispose()
        {
            if (_client.IsValueCreated) _client.Value.Dispose();
        }

        /* ── helpers ───────────────────────────────────────────────────── */

        internal static IAmazonS3 CreateClient(R2StorageOptions options)
        {
            EnsureConfigured(options);

            var serviceUrl = string.IsNullOrWhiteSpace(options.ServiceUrl)
                ? $"https://{options.AccountId}.r2.cloudflarestorage.com"
                : options.ServiceUrl;

            var config = new AmazonS3Config
            {
                ServiceURL = serviceUrl,
                ForcePathStyle = true,
                AuthenticationRegion = "auto",
                // R2 rejects some of the SDK's default integrity checksums.
                RequestChecksumCalculation = RequestChecksumCalculation.WHEN_REQUIRED,
                ResponseChecksumValidation = ResponseChecksumValidation.WHEN_REQUIRED,
            };

            return new AmazonS3Client(
                new BasicAWSCredentials(options.AccessKeyId, options.SecretAccessKey), config);
        }

        private static void EnsureConfigured(R2StorageOptions options)
        {
            var missing = new List<string>();
            if (string.IsNullOrWhiteSpace(options.AccountId) && string.IsNullOrWhiteSpace(options.ServiceUrl))
                missing.Add("AccountId");
            if (string.IsNullOrWhiteSpace(options.AccessKeyId)) missing.Add("AccessKeyId");
            if (string.IsNullOrWhiteSpace(options.SecretAccessKey)) missing.Add("SecretAccessKey");

            if (missing.Count > 0)
                throw new InvalidOperationException(
                    "R2 storage is not configured. Missing: " +
                    string.Join(", ", missing.Select(m => "R2Storage:" + m)) + ". " +
                    "Set them in appsettings, user-secrets (dev) or R2Storage__* environment variables (prod).");
        }

        private long ResolveClientId()
        {
            var claim = _httpContext.HttpContext?.User?.FindFirst("ClientId")?.Value;
            if (!long.TryParse(claim, out var clientId) || clientId <= 0)
                throw new InvalidOperationException("No tenant context — cannot upload files.");
            return clientId;
        }

        private static bool IsAbsoluteUrl(string path) =>
            path.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
            path.StartsWith("https://", StringComparison.OrdinalIgnoreCase);

        private static string Normalise(string path) =>
            path.Replace('\\', '/').TrimStart('/');
    }
}
