using System.Net;
using Amazon.S3;
using Amazon.S3.Model;
using Dooura.Application.Common.Interfaces;
using Microsoft.Extensions.Options;

namespace Dooura.Infrastructure.Storage
{
    /// <summary>
    /// Private files in a separate R2 bucket that has NO public domain. The normal bucket
    /// is served publicly, so this refuses to fall back to it: without
    /// <c>R2Storage:PrivateBucketName</c> uploads fail instead of becoming public.
    /// </summary>
    public sealed class R2PrivateFileStore : IPrivateFileStore, IDisposable
    {
        private readonly R2StorageOptions _options;
        private readonly Lazy<IAmazonS3> _client;

        public R2PrivateFileStore(IOptions<R2StorageOptions> options)
        {
            _options = options.Value;
            _client = new Lazy<IAmazonS3>(() => R2FileStorageService.CreateClient(_options));
        }

        public async Task<string> SaveAsync(long clientId, string folder, string extension, Stream content, string contentType, CancellationToken ct)
        {
            var key = PrivateFileReference.NewKey(clientId, folder, extension);
            // The S3 signer needs a known length.
            using var body = new MemoryStream();
            await content.CopyToAsync(body, ct);
            body.Position = 0;
            await _client.Value.PutObjectAsync(new PutObjectRequest
            {
                BucketName = Bucket(),
                Key = key,
                InputStream = body,
                AutoCloseStream = false,
                ContentType = contentType,
                DisablePayloadSigning = true, // R2 does not support streaming SigV4 payload signing.
            }, ct);
            return PrivateFileReference.Prefix + key;
        }

        public async Task<Stream?> OpenReadAsync(long clientId, string reference, CancellationToken ct)
        {
            var key = PrivateFileReference.KeyFor(clientId, reference);
            if (key is null) return null;
            try
            {
                using var response = await _client.Value.GetObjectAsync(new GetObjectRequest { BucketName = Bucket(), Key = key }, ct);
                var copy = new MemoryStream(); // screenshots are capped at 5 MB
                await response.ResponseStream.CopyToAsync(copy, ct);
                copy.Position = 0;
                return copy;
            }
            catch (AmazonS3Exception ex) when (ex.StatusCode == HttpStatusCode.NotFound)
            {
                return null;
            }
        }

        public void Dispose()
        {
            if (_client.IsValueCreated) _client.Value.Dispose();
        }

        private string Bucket()
        {
            if (string.IsNullOrWhiteSpace(_options.PrivateBucketName))
                throw new InvalidOperationException("R2Storage:PrivateBucketName is not configured. Create a bucket without a public domain for screenshots.");
            if (string.Equals(_options.PrivateBucketName, _options.BucketName, StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("R2Storage:PrivateBucketName must not be the public bucket.");
            return _options.PrivateBucketName;
        }
    }
}
