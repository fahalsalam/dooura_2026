namespace Dooura.Application.SiteMaster.DTOs
{
    /// <summary>
    /// Body for <c>postSite</c> (SP_Site flag 2) and <c>putSite</c> (flag 3).
    ///
    /// Every field except <see cref="SiteName"/> is optional and NULLABLE on purpose:
    /// the service serializes with <c>NullValueHandling.Ignore</c>, so a null is dropped
    /// from the JSON and the SP leaves that column untouched, while an empty string is
    /// sent through and CLEARS the column. That is what lets the edit form blank a field.
    /// </summary>
    public class SiteUpsertRequest
    {
        /// <summary>Display name. Required on create; unique per tenant.</summary>
        public string SiteName { get; set; } = string.Empty;

        /// <summary>Short code for the site (e.g. "MT12"). Optional.</summary>
        public string? SiteCode { get; set; }

        /// <summary>Street address. Optional.</summary>
        public string? Address { get; set; }

        /// <summary>City / emirate. Optional.</summary>
        public string? City { get; set; }

        /// <summary>On-site contact name. Optional.</summary>
        public string? ContactPerson { get; set; }

        /// <summary>On-site contact phone. Optional.</summary>
        public string? ContactPhone { get; set; }

        /// <summary>Free-form JSON for future per-site attributes. Optional.</summary>
        public string? SiteDetailsJson { get; set; }

        /// <summary>Soft-delete flag. Defaults to true on create.</summary>
        public bool? IsActive { get; set; }
    }

    /// <summary>
    /// Body for <c>putSiteEmployees</c> (SP_Site flag 21) — REPLACES the site's whole
    /// crew. This is what the bulk-assign screen saves: send every employee who should
    /// be on the site, and an empty array clears it.
    /// </summary>
    public class SiteEmployeesUpsertRequest
    {
        /// <summary>The site whose employee list is being replaced.</summary>
        public int SiteId { get; set; }

        /// <summary>The full set of user ids for this site. Must all exist for the tenant.</summary>
        public List<int> UserIds { get; set; } = new();
    }

    /// <summary>
    /// Body for <c>putProjectSites</c> (SP_Site flag 11) — REPLACES the project's whole
    /// site list. Send the complete set every time; an empty array unlinks all sites.
    /// </summary>
    public class ProjectSitesUpsertRequest
    {
        /// <summary>The project whose site list is being replaced.</summary>
        public int ProjectId { get; set; }

        /// <summary>The full set of site ids for this project. Must all exist for the tenant.</summary>
        public List<int> SiteIds { get; set; } = new();
    }
}
