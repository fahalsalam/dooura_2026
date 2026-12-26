namespace Dooura.Application.Common.Models
{
    /// <summary>
    /// What a file is FOR. Drives the size/MIME policy, the storage folder and
    /// the metadata row, so a new kind of upload is one enum value plus one
    /// policy entry — never a new upload endpoint.
    ///
    /// Values are persisted as INT in mtbl_Files.Scope, so NEVER renumber an
    /// existing member; only append.
    /// </summary>
    public enum FileScope
    {
        ProjectFile = 1,
        TaskAttachment = 2,
        SubtaskAttachment = 3,
        Screenshot = 4,
        BrandingLogo = 5,
        Other = 99,
    }

    /// <summary>Coarse bucket used for the storage folder and UI grouping.</summary>
    public enum FileCategory
    {
        Image = 1,
        Document = 2,
    }
}
