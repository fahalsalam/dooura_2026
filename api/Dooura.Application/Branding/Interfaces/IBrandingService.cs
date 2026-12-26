using Dooura.Application.Branding.DTOs;

namespace Dooura.Application.Branding.Interfaces
{
    public interface IBrandingService
    {
        /// <summary>Returns the tenant's branding row, or null if none saved yet.</summary>
        Task<BrandingRow?> GetBrandingAsync(long clientId, CancellationToken cancellationToken = default);

        /// <summary>Inserts or updates the tenant's branding and returns the saved row.</summary>
        Task<BrandingRow?> UpsertBrandingAsync(UpdateBrandingRequest request, long clientId, CancellationToken cancellationToken = default);
    }
}
