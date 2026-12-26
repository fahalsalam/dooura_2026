using Dooura.Application.SiteMaster.DTOs;

namespace Dooura.Application.SiteMaster.Interfaces
{
    /// <summary>
    /// Site master + project&lt;-&gt;site links, all served by the standalone
    /// <c>SP_Site</c> (see Scripts/SP_Site.sql). Mirrors the Project Category master.
    /// </summary>
    public interface ISiteService
    {
        /// <summary>SP_Site flag 1 — list sites for the tenant; <paramref name="isActive"/> null = all.</summary>
        Task<List<dynamic>> GetSitesAsync(long clientId, bool? isActive);

        /// <summary>SP_Site flag 2 — add a site; returns the new siteId.</summary>
        Task<dynamic?> CreateSiteAsync(SiteUpsertRequest request, long clientId);

        /// <summary>SP_Site flag 3 — update a site by id.</summary>
        Task<dynamic?> UpdateSiteAsync(int siteId, SiteUpsertRequest request, long clientId);

        /// <summary>SP_Site flag 4 — soft-delete a site by id (project links are kept).</summary>
        Task<dynamic?> DeleteSiteAsync(int siteId, long clientId, bool? isActive);

        /// <summary>SP_Site flag 10 — the sites linked to one project.</summary>
        Task<List<dynamic>> GetProjectSitesAsync(long clientId, int projectId);

        /// <summary>SP_Site flag 11 — replace a project's whole site list.</summary>
        Task<dynamic?> SetProjectSitesAsync(ProjectSitesUpsertRequest request, long clientId);

        /// <summary>SP_Site flag 20 — the employees mapped to one site.</summary>
        Task<List<dynamic>> GetSiteEmployeesAsync(long clientId, int siteId);

        /// <summary>SP_Site flag 21 — replace a site's whole crew (the bulk assign save).</summary>
        Task<dynamic?> SetSiteEmployeesAsync(SiteEmployeesUpsertRequest request, long clientId);
    }
}
