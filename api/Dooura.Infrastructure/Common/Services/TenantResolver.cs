using Dooura.Application.Common.Interfaces;
using Dooura.Core.Common.MultiTenant;
using Microsoft.AspNetCore.Http;

namespace Dooura.Infrastructure.Common.Services
{
    /// <summary>
    /// Works out which tenant a request belongs to, from the signed token ONLY.
    ///
    /// The ClientId claim is put there by Dooura's own token, which is minted
    /// at login. It cannot be set by the caller.
    ///
    /// Three other sources used to be accepted first — an X-Tenant-Id header, a
    /// ?tenantId= query parameter, and the request subdomain. They were removed:
    /// any of them let a caller nominate the tenant they wanted to be treated as,
    /// and since tenants share one database separated only by ClientID, that is
    /// the whole isolation boundary. They were also redundant, because every
    /// authenticated request already carries the claim.
    /// </summary>
    public class TenantResolver : ITenantResolver
    {
        private readonly ITenantService _tenantService;

        public TenantResolver(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        public async Task<ITenantContext> ResolveTenantAsync(HttpContext httpContext)
        {
            if (httpContext.User?.Identity?.IsAuthenticated != true)
                return TenantContext.Empty;

            var clientIdClaim = httpContext.User.FindFirst("ClientId")?.Value;
            if (string.IsNullOrEmpty(clientIdClaim) || !long.TryParse(clientIdClaim, out long clientId))
                return TenantContext.Empty;

            return await _tenantService.GetTenantContextAsync(clientId);
        }
    }
}
