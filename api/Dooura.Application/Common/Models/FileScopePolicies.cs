namespace Dooura.Application.Common.Models
{
    /// <summary>
    /// Per-scope rules: which category the scope falls under, its size cap and
    /// its allowed MIME types. The upload service reads this instead of
    /// branching on scope inside one if-tree.
    /// </summary>
    public record FileScopePolicy(
        FileCategory Category,
        long MaxSizeBytes,
        IReadOnlyList<string> AllowedContentTypes);

    public static class FileScopePolicies
    {
        private const long Mb = 1024 * 1024;

        private static readonly string[] ImageMimes =
            { "image/png", "image/jpeg", "image/webp", "image/gif" };

        private static readonly string[] PdfMimes =
            { "application/pdf" };

        // Office documents people actually attach to a construction/fit-out job.
        private static readonly string[] OfficeMimes =
        {
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "text/csv",
            "text/plain",
        };

        private static readonly string[] ProjectFileMimes =
            ImageMimes.Concat(PdfMimes).Concat(OfficeMimes).ToArray();

        private static readonly string[] AttachmentMimes =
            ImageMimes.Concat(PdfMimes).ToArray();

        private static readonly IReadOnlyDictionary<FileScope, FileScopePolicy> Map =
            new Dictionary<FileScope, FileScopePolicy>
            {
                // Drawings, specs, schedules — the widest allowance.
                [FileScope.ProjectFile] =
                    new(FileCategory.Document, 25 * Mb, ProjectFileMimes),

                // Task / subtask evidence — image or PDF.
                [FileScope.TaskAttachment] =
                    new(FileCategory.Document, 10 * Mb, AttachmentMimes),
                [FileScope.SubtaskAttachment] =
                    new(FileCategory.Document, 10 * Mb, AttachmentMimes),

                // One per capture interval per employee — keep it tight or blob
                // cost balloons.
                [FileScope.Screenshot] =
                    new(FileCategory.Image, 5 * Mb, ImageMimes),

                [FileScope.BrandingLogo] =
                    new(FileCategory.Image, 2 * Mb, ImageMimes),

                // Unknown scope — strictest defaults, bias towards rejection.
                [FileScope.Other] =
                    new(FileCategory.Document, 5 * Mb, PdfMimes),
            };

        public static FileScopePolicy For(FileScope scope) =>
            Map.TryGetValue(scope, out var policy) ? policy : Map[FileScope.Other];
    }
}
