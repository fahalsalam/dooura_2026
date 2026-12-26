using System.Data.SqlClient;
using System.Text.RegularExpressions;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.Common.Models;
using Dooura.Application.Files.DTOs;
using Dooura.Application.Files.Interfaces;
using Dooura.Infrastructure.Common.Data;
using Newtonsoft.Json;
using Newtonsoft.Json.Serialization;

namespace Dooura.Infrastructure.Files.Services
{
    /// <summary>
    /// The one path every upload takes: policy → sanitise → store bytes →
    /// write mtbl_Files. Keeping it in a single service is what stops a new
    /// upload surface from quietly skipping the size or MIME checks.
    /// </summary>
    public class FileService : IFileService
    {
        private static readonly JsonSerializerSettings SpJsonSettings = new()
        {
            ContractResolver = new CamelCasePropertyNamesContractResolver(),
            NullValueHandling = NullValueHandling.Ignore
        };

        private readonly ITenantService _tenantService;
        private readonly IFileStorageService _storage;

        public FileService(ITenantService tenantService, IFileStorageService storage)
        {
            _tenantService = tenantService;
            _storage = storage;
        }

        public async Task<FileRecordDto> UploadAsync(
            Stream content,
            string originalName,
            string contentType,
            long sizeBytes,
            FileScope scope,
            long? entityId,
            long clientId,
            long? uploadedByUserId,
            CancellationToken ct)
        {
            var policy = FileScopePolicies.For(scope);

            // Size cap is enforced HERE as well as at the controller, so the limit
            // is per-scope rather than one global number.
            if (sizeBytes > policy.MaxSizeBytes)
                throw new InvalidOperationException(
                    $"File exceeds the {policy.MaxSizeBytes / (1024 * 1024)} MB cap for {scope}.");

            var mime = (contentType ?? "").Trim().ToLowerInvariant();
            if (!policy.AllowedContentTypes.Contains(mime))
                throw new InvalidOperationException(
                    $"Content type '{mime}' is not allowed for {scope}. " +
                    $"Allowed: {string.Join(", ", policy.AllowedContentTypes)}.");

            var safeName = SanitiseFilename(originalName);
            var blobPath = BuildBlobPath(policy.Category, scope, entityId, safeName);

            var write = await _storage.UploadAsync(content, blobPath, mime, ct);

            var json = JsonConvert.SerializeObject(new
            {
                blobPath = write.BlobPath,
                originalName = safeName,
                contentType = mime,
                sizeBytes = write.SizeBytes > 0 ? write.SizeBytes : sizeBytes,
                scope = (int)scope,
                category = (int)policy.Category,
                entityId,
                uploadedByUserId
            }, SpJsonSettings);

            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 1),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };
            var row = await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(
                connection, "[dbo].[SP_File]", parameters);

            var fileId = ReadLong(row, "fileId") ?? 0;

            return new FileRecordDto
            {
                FileId = fileId,
                ReadUrl = await _storage.GetReadUrlAsync(write.BlobPath, TimeSpan.FromMinutes(15), ct),
                OriginalName = safeName,
                ContentType = mime,
                SizeBytes = write.SizeBytes > 0 ? write.SizeBytes : sizeBytes,
                Scope = scope,
                Category = policy.Category,
                EntityId = entityId,
                UploadedByUserId = uploadedByUserId,
                CreatedAt = DateTime.UtcNow,
            };
        }

        public async Task<List<FileRecordDto>> ListAsync(
            long clientId, FileScope scope, long? entityId, CancellationToken ct)
        {
            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 3),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@Scope", (int)scope),
                SqlStoredProcedure.InParam("@EntityId", (object?)entityId ?? DBNull.Value)
            };
            var rows = await SqlStoredProcedure.ExecuteQueryListDynamicAsync(
                connection, "[dbo].[SP_File]", parameters);

            var result = new List<FileRecordDto>();
            foreach (var row in rows)
                result.Add(await ToDtoAsync(row, ct));
            return result;
        }

        public async Task<FileRecordDto?> GetAsync(long clientId, long fileId, CancellationToken ct)
        {
            var row = await GetRawAsync(clientId, fileId);
            return row is null ? null : await ToDtoAsync(row, ct);
        }

        public async Task DeleteAsync(long clientId, long fileId, CancellationToken ct)
        {
            var row = await GetRawAsync(clientId, fileId)
                ?? throw new InvalidOperationException("File not found.");

            // Best-effort blob delete: if storage is unreachable the metadata row
            // is still soft-deleted, so the file leaves the API. An orphaned blob
            // can be reconciled later; a row that won't disappear cannot.
            try
            {
                await _storage.DeleteAsync(ReadString(row, "blobPath") ?? "", ct);
            }
            catch
            {
                /* swallow — the soft delete below still proceeds */
            }

            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 4),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@FileId", fileId)
            };
            await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(
                connection, "[dbo].[SP_File]", parameters);
        }

        /* ── helpers ───────────────────────────────────────────────────── */

        private async Task<dynamic?> GetRawAsync(long clientId, long fileId)
        {
            await using var connection = await OpenForTenantAsync(clientId);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 2),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@FileId", fileId)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(
                connection, "[dbo].[SP_File]", parameters);
        }

        private async Task<FileRecordDto> ToDtoAsync(dynamic row, CancellationToken ct)
        {
            var blobPath = ReadString(row, "blobPath") ?? "";
            return new FileRecordDto
            {
                FileId = ReadLong(row, "fileId") ?? 0,
                ReadUrl = await _storage.GetReadUrlAsync(blobPath, TimeSpan.FromMinutes(15), ct),
                OriginalName = ReadString(row, "originalName") ?? "",
                ContentType = ReadString(row, "contentType") ?? "",
                SizeBytes = ReadLong(row, "sizeBytes") ?? 0,
                Scope = (FileScope)(ReadLong(row, "scope") ?? 99),
                Category = (FileCategory)(ReadLong(row, "category") ?? 2),
                EntityId = ReadLong(row, "entityId"),
                UploadedByUserId = ReadLong(row, "uploadedByUserId"),
                CreatedAt = ReadDate(row, "createdAt") ?? DateTime.UtcNow,
            };
        }

        private async Task<SqlConnection> OpenForTenantAsync(long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            // UNOPENED on purpose — the SqlStoredProcedure helpers open it, and
            // handing them an already-open connection throws.
            return new SqlConnection(tenantContext.ConnectionString);
        }

        private static object? Raw(dynamic row, string key)
        {
            if (row is IDictionary<string, object?> dict)
                return dict.TryGetValue(key, out var v) ? v : null;
            return null;
        }

        private static string? ReadString(dynamic row, string key)
        {
            object? v = Raw(row, key);
            return v is null || v is DBNull ? null : v.ToString();
        }

        private static long? ReadLong(dynamic row, string key)
        {
            object? v = Raw(row, key);
            if (v is null || v is DBNull) return null;
            return long.TryParse(v.ToString(), out var n) ? n : null;
        }

        private static DateTime? ReadDate(dynamic row, string key)
        {
            object? v = Raw(row, key);
            if (v is null || v is DBNull) return null;
            return v is DateTime dt ? dt
                : DateTime.TryParse(v.ToString(), out var parsed) ? parsed : null;
        }

        /// <summary>
        /// Path layout:
        ///   {images|documents}/{scopeSlug}/{entityId|_}/{yyyyMMdd}/{guid}-{safe-name}
        ///
        /// The guid prefix means re-uploading the same logical file never
        /// overwrites the previous one — every upload is its own immutable blob.
        /// </summary>
        private static string BuildBlobPath(FileCategory cat, FileScope scope, long? entityId, string filename)
        {
            var folder = cat == FileCategory.Image ? "images" : "documents";
            var entityToken = entityId?.ToString() ?? "_";
            var datePart = DateTime.UtcNow.ToString("yyyyMMdd");
            var prefix = Guid.NewGuid().ToString("N").Substring(0, 12);
            return $"{folder}/{ScopeSlug(scope)}/{entityToken}/{datePart}/{prefix}-{filename}";
        }

        private static string ScopeSlug(FileScope scope) => scope switch
        {
            FileScope.ProjectFile       => "project",
            FileScope.TaskAttachment    => "task",
            FileScope.SubtaskAttachment => "subtask",
            FileScope.Screenshot        => "screenshot",
            FileScope.BrandingLogo      => "branding",
            _                           => "other",
        };

        private static readonly Regex InvalidChars = new(@"[^A-Za-z0-9._-]+", RegexOptions.Compiled);

        /// <summary>
        /// Browser-supplied filenames are untrusted:
        ///   1. keep only the last path segment (defeats "../" traversal),
        ///   2. replace anything outside [A-Za-z0-9._-] with "-",
        ///   3. lowercase the extension,
        ///   4. cap at 120 chars.
        /// </summary>
        private static string SanitiseFilename(string raw)
        {
            var name = string.IsNullOrWhiteSpace(raw) ? "file" : raw.Trim();
            name = Path.GetFileName(name);
            var ext = Path.GetExtension(name).ToLowerInvariant();
            var body = Path.GetFileNameWithoutExtension(name);
            body = InvalidChars.Replace(body, "-").Trim('-');
            if (string.IsNullOrEmpty(body)) body = "file";
            var combined = body + ext;
            return combined.Length > 120 ? combined.Substring(0, 120) : combined;
        }
    }
}
