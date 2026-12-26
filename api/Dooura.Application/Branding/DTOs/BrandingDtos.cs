namespace Dooura.Application.Branding.DTOs
{
    /// <summary>
    /// One row from mtbl_BrandingMaster. Property names match SP output columns
    /// (case-insensitive) so SqlStoredProcedure.MapCurrentRowTo can hydrate it.
    /// </summary>
    public class BrandingRow
    {
        public int BrandingId { get; set; }
        public long ClientId { get; set; }
        public string? CompanyName { get; set; }
        public string? LogoUrl { get; set; }
        public string? PrimaryColor { get; set; }
        public string? AccentColor { get; set; }
        public string? ThemeMode { get; set; }
        public string? DetailsJson { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
    }

    /// <summary>Body for PUT /branding — only branding-owned fields.</summary>
    public class UpdateBrandingRequest
    {
        public string? CompanyName { get; set; }
        public string? LogoUrl { get; set; }
        public string? PrimaryColor { get; set; }
        public string? AccentColor { get; set; }
        public string? ThemeMode { get; set; }
    }
}
