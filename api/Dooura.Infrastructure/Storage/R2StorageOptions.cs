namespace Dooura.Infrastructure.Storage
{
    /// <summary>
    /// Config for Cloudflare R2, accessed directly through its S3-compatible API.
    /// Bound from the <c>R2Storage</c> section.
    ///
    /// Create an R2 API token (Object Read &amp; Write, scoped to the bucket) in the
    /// Cloudflare dashboard. Never commit the secret: use
    /// <c>dotnet user-secrets set "R2Storage:SecretAccessKey" "…"</c> in dev, or the
    /// <c>R2Storage__SecretAccessKey</c> environment variable in production.
    /// </summary>
    public class R2StorageOptions
    {
        public const string SectionName = "R2Storage";

        /// <summary>Cloudflare account id — builds https://{AccountId}.r2.cloudflarestorage.com.</summary>
        public string AccountId { get; set; } = string.Empty;

        /// <summary>R2 API token access key id.</summary>
        public string AccessKeyId { get; set; } = string.Empty;

        /// <summary>R2 API token secret access key.</summary>
        public string SecretAccessKey { get; set; } = string.Empty;

        public string BucketName { get; set; } = string.Empty;

        /// <summary>Second bucket, with NO public domain, for employee screenshots. See R2PrivateFileStore.</summary>
        public string PrivateBucketName { get; set; } = string.Empty;

        /// <summary>
        /// Public base URL of the bucket — its custom domain or r2.dev URL, e.g.
        /// https://files.example.com. Read URLs are {PublicBaseUrl}/{key}.
        /// </summary>
        public string PublicBaseUrl { get; set; } = string.Empty;

        /// <summary>Optional S3 endpoint override (e.g. an EU jurisdiction endpoint). Defaults from AccountId.</summary>
        public string ServiceUrl { get; set; } = string.Empty;
    }

    /// <summary>Config for the local-disk fallback provider (<c>LocalStorage</c> section).</summary>
    public class LocalDiskStorageOptions
    {
        public const string SectionName = "LocalStorage";

        /// <summary>Directory files are written under. Relative paths resolve from the content root.</summary>
        public string RootPath { get; set; } = "App_Data/files";

        /// <summary>Folder for private files; must be outside RootPath. Empty = "{RootPath}_private".</summary>
        public string PrivateRootPath { get; set; } = string.Empty;

        /// <summary>
        /// Public base URL that maps to <see cref="RootPath"/>, e.g.
        /// "http://localhost:5209/files". Used to build read URLs.
        /// </summary>
        public string PublicBaseUrl { get; set; } = string.Empty;
    }
}
